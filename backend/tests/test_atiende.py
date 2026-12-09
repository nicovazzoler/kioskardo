import uuid

from sqlalchemy import select

from app import demo
from app.modelos import Caja, Empleado, Kiosko, Venta
from tests.test_cajas import cerrar
from tests.test_productos import nuevo_producto
from tests.test_turnos import guardar_empleado
from tests.test_ventas import item, pago, vender

PIN = "a" * 64


def guardar(cliente, empleado, **cambios):
    datos = {"nombre": empleado["nombre"], "activo": empleado["activo"], **cambios}
    return cliente.put(f"/api/empleados/{empleado['id']}", json=datos)


def test_el_pin_se_guarda_como_hash_y_se_puede_quitar(cliente):
    ana = guardar_empleado(cliente, "Ana")
    assert ana["pin_hash"] is None

    assert guardar(cliente, ana, pin_hash=PIN).json()["pin_hash"] == PIN
    assert guardar(cliente, ana, pin_hash=None).json()["pin_hash"] is None


def test_guardar_sin_el_campo_no_borra_el_pin(cliente):
    ana = guardar_empleado(cliente, "Ana")
    guardar(cliente, ana, pin_hash=PIN)

    assert guardar(cliente, ana, activo=False).json()["pin_hash"] == PIN


def test_el_pin_tiene_que_ser_un_hash(cliente):
    ana = guardar_empleado(cliente, "Ana")
    assert guardar(cliente, ana, pin_hash="1234").status_code == 422


def test_la_venta_queda_a_nombre_de_quien_atendia(cliente, caja):
    ana = guardar_empleado(cliente, "Ana")
    producto = nuevo_producto(cliente)

    venta = vender(cliente, caja, [item(producto)], [pago(50000)], empleado=ana).json()

    assert venta["empleado_id"] == ana["id"]
    assert cliente.get(f"/api/cajas/{caja['id']}/ventas").json()[0]["empleado_id"] == ana["id"]


def test_una_venta_sin_empleado_sigue_valiendo(cliente, caja):
    producto = nuevo_producto(cliente)
    venta = vender(cliente, caja, [item(producto)], [pago(50000)])
    assert venta.status_code == 200
    assert venta.json()["empleado_id"] is None


def test_no_se_vende_a_nombre_de_un_empleado_de_otro_kiosko(cliente, caja, sesion):
    otro = Kiosko(nombre="Otro")
    sesion.add(otro)
    sesion.flush()
    ajeno = Empleado(kiosko_id=otro.id, nombre="Ajeno")
    sesion.add(ajeno)
    sesion.flush()
    producto = nuevo_producto(cliente)

    respuesta = vender(
        cliente, caja, [item(producto)], [pago(50000)], empleado={"id": str(ajeno.id)}
    )
    assert respuesta.status_code == 422


def test_el_turno_guarda_quien_abrio_y_quien_cerro(cliente):
    ana = guardar_empleado(cliente, "Ana")
    juan = guardar_empleado(cliente, "Juan")
    caja = cliente.put(
        f"/api/cajas/{uuid.uuid4()}", json={"monto_inicial": 0, "abierta_por": ana["id"]}
    ).json()
    assert caja["abierta_por"] == ana["id"]
    assert caja["cerrada_por"] is None

    cerrada = cerrar(cliente, caja, contado=0, cerrada_por=juan).json()
    assert (cerrada["abierta_por"], cerrada["cerrada_por"]) == (ana["id"], juan["id"])


def test_reintentar_el_cierre_no_cambia_quien_cerro(cliente, caja):
    ana = guardar_empleado(cliente, "Ana")
    juan = guardar_empleado(cliente, "Juan")
    cerrar(cliente, caja, contado=1000000, cerrada_por=ana)

    assert (
        cerrar(cliente, caja, contado=1000000, cerrada_por=juan).json()["cerrada_por"] == ana["id"]
    )


def test_la_demo_tiene_pin_y_cada_venta_tiene_quien_la_hizo(sesion, kiosko):
    demo.reiniciar(sesion, kiosko)

    for empleado in sesion.scalars(select(Empleado)):
        assert empleado.pin_hash == demo.hashear_codigo(str(empleado.id), demo.CODIGO_ADMIN)
    assert sesion.scalar(select(Venta).where(Venta.empleado_id.is_(None))) is None
    for caja in sesion.scalars(select(Caja)):
        assert caja.abierta_por is not None
        assert (caja.cerrada_por is None) == (caja.cerrada_en is None)
