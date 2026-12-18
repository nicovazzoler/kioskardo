import io
from datetime import UTC, datetime

from openpyxl import load_workbook

from app.modelos import Kiosko, Producto
from app.rutas.exportar import nombre_de_archivo
from tests.test_cajas import cerrar, movimiento
from tests.test_productos import mover_stock, nuevo_producto
from tests.test_turnos import guardar_empleado, guardar_presencia
from tests.test_ventas import item, pago, vender


def bajar(cliente):
    respuesta = cliente.get("/api/exportar")
    assert respuesta.status_code == 200, respuesta.text
    return respuesta, load_workbook(io.BytesIO(respuesta.content))


def filas(libro, hoja):
    return [list(fila) for fila in libro[hoja].iter_rows(min_row=2, values_only=True)]


def anulada_al_final(fila):
    return fila[-1] == "Sí"


def test_el_nombre_del_archivo_no_tiene_acentos_y_usa_el_dia_de_argentina():
    # 01:30 UTC del 10 todavía es 9 en Argentina.
    ahora = datetime(2026, 12, 10, 1, 30, tzinfo=UTC)
    assert nombre_de_archivo("Almacén Don José", ahora) == (
        "kioskardo-almacen-don-jose-2026-12-09.xlsx"
    )


def test_trae_una_hoja_por_tema(cliente):
    respuesta, libro = bajar(cliente)
    assert 'filename="kioskardo-kiosko-de-prueba-' in respuesta.headers["content-disposition"]
    assert libro.sheetnames == [
        "Productos",
        "Ventas",
        "Productos vendidos",
        "Turnos",
        "Horas",
        "Movimientos de caja",
    ]


def test_los_numeros_coinciden_con_lo_cargado(cliente, caja, sesion):
    producto = nuevo_producto(cliente, categoria="golosinas", costo=30000)
    mover_stock(cliente, producto["id"], "compra", 10)
    juan = guardar_empleado(cliente, "Juan")
    vender(
        cliente,
        caja,
        [item(producto, cantidad=3)],
        [pago(100000), pago(50000, "debito")],
        empleado=juan,
    )
    anulada = vender(cliente, caja, [item(producto)], [pago(50000)]).json()
    cliente.post(f"/api/ventas/{anulada['id']}/anular")
    movimiento(cliente, caja, "egreso", 20000, motivo="Hielo")
    guardar_presencia(cliente, caja, juan, "2026-11-20T08:00:00-03:00", "2026-11-20T12:30:00-03:00")
    cerrar(cliente, caja, contado=1075000, nota="Faltaron $50", cerrada_por=juan)

    _, libro = bajar(cliente)

    assert filas(libro, "Productos") == [
        ["7790580123456", "Alfajor Guaymallén", "Golosinas", "unidad", 500, 300, 7, 0, "Sí"]
    ]
    # Las dos ventas tienen la misma hora: se ordenan con la anulada al final.
    ventas = sorted(filas(libro, "Ventas"), key=anulada_al_final)
    assert [v[2:] for v in ventas] == [
        ["Juan", None, 1500, 1000, 500, None, None, None, None],
        [None, None, 500, 500, None, None, None, None, "Sí"],
    ]
    assert ventas[0][0] == datetime(2026, 9, 30, 10, 0)
    assert (
        ventas[0][1]
        == next(
            v["id"]
            for v in cliente.get(f"/api/cajas/{caja['id']}/ventas").json()
            if not v["anulada"]
        )[:8].upper()
    )
    assert [i[2:] for i in sorted(filas(libro, "Productos vendidos"), key=anulada_al_final)] == [
        ["Alfajor", 3, 500, 1500, None],
        ["Alfajor", 1, 500, 500, "Sí"],
    ]
    # Inicial 10.000 + 1.000 en efectivo - 200 de egreso = 10.800 esperado; se contaron 10.750.
    turno = filas(libro, "Turnos")[0]
    # La caja del fixture se abrió sin nadie: Abrió queda vacío.
    assert turno[2:] == [
        "Juan",
        None,
        "Juan",
        10000,
        1,
        1500,
        0,
        1000,
        500,
        0,
        0,
        0,
        0,
        200,
        10800,
        10750,
        -50,
        "Faltaron $50",
    ]
    assert filas(libro, "Horas") == [
        ["Juan", datetime(2026, 11, 20, 8, 0), datetime(2026, 11, 20, 12, 30), 4.5]
    ]
    assert [m[1:] for m in filas(libro, "Movimientos de caja")] == [["Egreso", 200, "Hielo"]]


def test_no_trae_datos_de_otro_kiosko(cliente, sesion):
    otro = Kiosko(nombre="Otro")
    sesion.add(otro)
    sesion.flush()
    sesion.add(Producto(kiosko_id=otro.id, nombre="Ajeno", precio_venta=100))
    sesion.flush()
    nuevo_producto(cliente)

    _, libro = bajar(cliente)
    assert [p[1] for p in filas(libro, "Productos")] == ["Alfajor Guaymallén"]
