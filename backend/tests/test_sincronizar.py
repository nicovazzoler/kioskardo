import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import update

from app.modelos import MovimientoStock, Producto, Venta
from app.sembrador import vaciar_datos
from tests.test_productos import mover_stock, nuevo_producto
from tests.test_ventas import item, pago, vender

# En los tests todo corre en una sola transacción y now() no avanza: para que algo sea "de antes"
# hay que fecharlo a mano.
HACE_UNA_HORA = datetime.now(UTC) - timedelta(hours=1)
DESDE = (datetime.now(UTC) - timedelta(minutes=30)).isoformat()


def envejecer(sesion):
    sesion.execute(update(Producto).values(actualizado_en=HACE_UNA_HORA))
    sesion.execute(update(MovimientoStock).values(creado_en=HACE_UNA_HORA))
    sesion.execute(update(Venta).values(actualizado_en=HACE_UNA_HORA))
    sesion.flush()


def sincronizar(cliente, **parametros):
    respuesta = cliente.get("/api/sincronizar", params=parametros)
    assert respuesta.status_code == 200, respuesta.text
    return respuesta.json()


def ids(filas):
    return {fila["id"] for fila in filas}


def test_la_primera_vez_trae_todo(cliente, caja):
    alfajor = nuevo_producto(cliente)
    vender(cliente, caja, [item(alfajor)], [pago(50000)])

    datos = sincronizar(cliente)

    assert datos["productos_completos"] and datos["ventas_completas"]
    assert ids(datos["productos"]) == {alfajor["id"]}
    assert len(datos["ventas"]) == 1
    assert datos["caja"]["id"] == caja["id"]
    assert datos["kiosko"]["nombre"] == "Kiosko de prueba"


def test_despues_trae_solo_los_productos_editados_o_con_stock_movido(cliente, sesion):
    quieto = nuevo_producto(cliente, codigo_barras="1")
    editado = nuevo_producto(cliente, codigo_barras="2")
    con_compra = nuevo_producto(cliente, codigo_barras="3")
    envejecer(sesion)

    cambio = {"nombre": "Otro nombre", "precio_venta": 1}
    cliente.put(f"/api/productos/{editado['id']}", json=cambio)
    mover_stock(cliente, con_compra["id"], "compra", 24)
    datos = sincronizar(cliente, desde=DESDE)

    assert not datos["productos_completos"]
    assert ids(datos["productos"]) == {editado["id"], con_compra["id"]}
    assert quieto["id"] not in ids(datos["productos"])
    assert next(p for p in datos["productos"] if p["id"] == con_compra["id"])["stock"] == 24


def test_trae_las_ventas_nuevas_y_las_anuladas(cliente, sesion, caja):
    vieja = str(uuid.uuid4())
    anulada = str(uuid.uuid4())
    vender(cliente, caja, [item()], [pago(50000)], venta_id=vieja)
    vender(cliente, caja, [item()], [pago(50000)], venta_id=anulada)
    envejecer(sesion)

    cliente.post(f"/api/ventas/{anulada}/anular")
    nueva = vender(cliente, caja, [item()], [pago(50000)]).json()
    datos = sincronizar(cliente, desde=DESDE, caja=caja["id"])

    assert not datos["ventas_completas"]
    assert ids(datos["ventas"]) == {anulada, nueva["id"]}
    assert next(v for v in datos["ventas"] if v["id"] == anulada)["anulada"]


def test_si_el_dispositivo_tiene_otra_caja_trae_todas_las_ventas(cliente, sesion, caja):
    vender(cliente, caja, [item()], [pago(50000)])
    envejecer(sesion)

    datos = sincronizar(cliente, desde=DESDE, caja=str(uuid.uuid4()))

    assert datos["ventas_completas"]
    assert len(datos["ventas"]) == 1


def test_sin_caja_abierta_no_trae_ventas(cliente):
    datos = sincronizar(cliente, desde=DESDE)

    assert datos["caja"] is None
    assert datos["ventas"] == [] and datos["ventas_completas"]


def test_si_se_vaciaron_los_datos_trae_todo_de_nuevo(cliente, sesion, kiosko):
    nuevo_producto(cliente)
    envejecer(sesion)
    vaciar_datos(sesion, kiosko.id)
    reemplazo = nuevo_producto(cliente, codigo_barras="2")

    datos = sincronizar(cliente, desde=DESDE)

    assert datos["productos_completos"] and datos["ventas_completas"]
    assert ids(datos["productos"]) == {reemplazo["id"]}
