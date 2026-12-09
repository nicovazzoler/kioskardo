"""Con varios kioskos en la misma base, cada token ve y toca solo lo de su kiosko."""

import base64
import json
import time
import uuid
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient

from app import demo
from app.main import app
from app.modelos import Kiosko, Producto
from app.sesion import _firmar, crear_token
from tests.test_productos import nuevo_producto
from tests.test_ventas import item, pago, vender
from tests.test_vivo import esperar_al_servidor


@pytest.fixture
def otro_kiosko(sesion, kiosko):
    sesion.refresh(kiosko)
    # Creado después: el primero, el de los tokens viejos y del login con clave, es `kiosko`.
    otro = Kiosko(nombre="Otro kiosko", creado_en=kiosko.creado_en + timedelta(days=1))
    sesion.add(otro)
    sesion.flush()
    return otro


def cliente_de(kiosko):
    return TestClient(app, headers={"Authorization": f"Bearer {crear_token(kiosko.id)}"})


@pytest.fixture
def a(cliente, con_clave, kiosko):
    return cliente_de(kiosko)


@pytest.fixture
def b(cliente, con_clave, otro_kiosko):
    return cliente_de(otro_kiosko)


def abrir_caja(cliente):
    respuesta = cliente.put(f"/api/cajas/{uuid.uuid4()}", json={"monto_inicial": 1000000})
    assert respuesta.status_code == 200, respuesta.text
    return respuesta.json()


def test_cada_kiosko_ve_solo_sus_productos(a, b):
    nuevo_producto(a, nombre="Alfajor de A")
    assert [p["nombre"] for p in a.get("/api/productos").json()] == ["Alfajor de A"]
    assert b.get("/api/productos").json() == []


def test_no_se_pisa_ni_se_mueve_el_producto_de_otro_kiosko(a, b):
    producto = nuevo_producto(a)
    url = f"/api/productos/{producto['id']}"
    assert b.put(url, json={"nombre": "Pisado", "precio_venta": 1}).status_code == 404
    movimiento = {"id": str(uuid.uuid4()), "motivo": "compra", "cantidad": 5}
    assert b.post(f"{url}/movimientos-stock", json=movimiento).status_code == 404
    assert a.get("/api/productos").json()[0]["nombre"] == "Alfajor Guaymallén"


def test_el_mismo_codigo_de_barras_puede_estar_en_dos_kioskos(a, b):
    nuevo_producto(a, codigo_barras="7790000000010")
    nuevo_producto(b, codigo_barras="7790000000010")


def test_cajas_y_ventas_de_otro_kiosko_no_se_ven_ni_se_tocan(a, b):
    caja = abrir_caja(a)
    venta = vender(a, caja, [item()], [pago(50000)]).json()

    assert b.get("/api/cajas/abierta").json() is None
    assert b.get("/api/cajas").json() == []
    for ruta in ("", "/ventas", "/movimientos", "/presencias"):
        assert b.get(f"/api/cajas/{caja['id']}{ruta}").status_code == 404
    assert b.post(f"/api/ventas/{venta['id']}/anular").status_code == 404
    assert vender(b, caja, [item()], [pago(50000)]).status_code == 422
    cierre = {"monto_contado": 0}
    assert b.post(f"/api/cajas/{caja['id']}/cerrar", json=cierre).status_code == 404

    # Cada kiosko tiene su propia caja abierta.
    abrir_caja(b)


def test_un_movimiento_de_caja_de_otro_kiosko_no_se_devuelve(a, b):
    movimiento = {
        "id": str(uuid.uuid4()),
        "tipo": "ingreso",
        "monto": 10000,
        "motivo": "Cambio",
        "creado_en": "2026-12-09T10:00:00-03:00",
    }
    respuesta = a.post(f"/api/cajas/{abrir_caja(a)['id']}/movimientos", json=movimiento)
    assert respuesta.status_code == 200
    respuesta = b.post(f"/api/cajas/{abrir_caja(b)['id']}/movimientos", json=movimiento)
    assert respuesta.status_code == 404


def test_empleados_y_datos_del_negocio_son_de_cada_kiosko(a, b):
    empleado = str(uuid.uuid4())
    assert a.put(f"/api/empleados/{empleado}", json={"nombre": "Ana"}).status_code == 200
    assert b.get("/api/empleados").json() == []
    assert b.put(f"/api/empleados/{empleado}", json={"nombre": "Pisada"}).status_code == 404
    assert a.get("/api/kiosko").json()["nombre"] == "Kiosko de prueba"
    assert b.get("/api/kiosko").json()["nombre"] == "Otro kiosko"


def test_el_login_con_clave_y_los_tokens_viejos_van_al_primer_kiosko(cliente, con_clave, b):
    token = cliente.post("/api/sesion", json={"clave": "kiosco123"}).json()["token"]
    con_login = TestClient(app, headers={"Authorization": f"Bearer {token}"})
    assert con_login.get("/api/kiosko").json()["nombre"] == "Kiosko de prueba"

    datos = base64.urlsafe_b64encode(json.dumps({"vence": time.time() + 60}).encode()).decode()
    viejo = TestClient(app, headers={"Authorization": f"Bearer {datos}.{_firmar(datos)}"})
    assert viejo.get("/api/kiosko").json()["nombre"] == "Kiosko de prueba"


def test_un_token_de_un_kiosko_que_no_existe_no_vale(cliente, con_clave):
    inexistente = TestClient(app, headers={"Authorization": f"Bearer {crear_token(uuid.uuid4())}"})
    assert inexistente.get("/api/productos").status_code == 401


def test_en_vivo_cada_kiosko_tiene_su_sala(entrar, con_clave, kiosko, otro_kiosko):
    venta = {"items": [], "total": 0, "recibido": None, "cobrada": None}
    with (
        entrar("caja", token=crear_token(kiosko.id)) as caja,
        entrar("pantalla", token=crear_token(otro_kiosko.id)) as pantalla_de_otro,
    ):
        caja.send_json({"tipo": "venta", "venta": venta})
        esperar_al_servidor(caja)
        # Si la venta le hubiera llegado, vendría antes que el pong.
        esperar_al_servidor(pantalla_de_otro)


def test_reiniciar_la_demo_no_toca_otros_kioskos(sesion, kiosko, otro_kiosko):
    sesion.add(Producto(kiosko_id=otro_kiosko.id, nombre="Del otro", precio_venta=100))
    sesion.flush()
    demo.reiniciar(sesion, kiosko)
    assert [p.nombre for p in sesion.query(Producto).filter_by(kiosko_id=otro_kiosko.id)] == [
        "Del otro"
    ]
