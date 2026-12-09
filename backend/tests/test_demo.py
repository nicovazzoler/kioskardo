from datetime import UTC, datetime

import pytest
from sqlalchemy import func, select

from app import demo
from app.config import config
from app.modelos import Caja, Empleado, MotivoStock, MovimientoStock, Producto
from app.sembrador import ARGENTINA, CATALOGO


@pytest.fixture
def en_demo(monkeypatch):
    monkeypatch.setattr(config, "modo_demo", True)


def test_el_hash_del_codigo_coincide_con_el_del_frontend():
    # El mismo caso que frontend/src/lib/codigoAdmin.test.ts.
    esperado = "2d7bf9b56fbe0a7baf3eba78c547f6059a417ceeee103d49f67e22f9d21bfb8a"
    assert demo.hashear_codigo("kiosko-1", "1234") == esperado


def test_reiniciar_deja_los_datos_de_muestra_y_el_codigo(sesion, kiosko):
    kiosko.nombre = "Lo cambió un visitante"
    demo.reiniciar(sesion, kiosko)

    assert sesion.scalar(select(func.count()).select_from(Producto)) == len(CATALOGO)
    assert sesion.scalar(select(func.count()).select_from(Empleado)) == 4
    abiertas = select(func.count()).select_from(Caja).where(Caja.cerrada_en.is_(None))
    assert sesion.scalar(abiertas) == 1
    assert kiosko.nombre == "Kiosko de la esquina"
    assert kiosko.codigo_admin_hash == demo.hashear_codigo(str(kiosko.id), "1234")


def test_reiniciar_varias_veces_no_infla_el_stock(sesion, kiosko):
    for _ in range(2):
        demo.reiniciar(sesion, kiosko)

    # Lo que queda es lo que el catálogo dice que sobra, más lo que volvió por ventas anuladas.
    for articulo in CATALOGO:
        movimientos = select(func.coalesce(func.sum(MovimientoStock.cantidad), 0)).where(
            MovimientoStock.producto_id == articulo.id
        )
        devuelto = sesion.scalar(movimientos.where(MovimientoStock.motivo == MotivoStock.ANULACION))
        assert sesion.scalar(movimientos) - devuelto == articulo.sobra, articulo.nombre


def test_el_reinicio_es_a_las_5_de_argentina():
    assert demo.segundos_hasta_el_reinicio(datetime(2026, 12, 1, 4, tzinfo=ARGENTINA)) == 3600
    assert demo.segundos_hasta_el_reinicio(datetime(2026, 12, 1, 5, tzinfo=ARGENTINA)) == 86400
    # 07:00 UTC son las 04:00 en Argentina.
    assert demo.segundos_hasta_el_reinicio(datetime(2026, 12, 1, 7, tzinfo=UTC)) == 3600


def test_el_kiosko_dice_si_es_demo(cliente, monkeypatch):
    assert cliente.get("/api/kiosko").json()["demo"] is False
    monkeypatch.setattr(config, "modo_demo", True)
    assert cliente.get("/api/kiosko").json()["demo"] is True


def test_reiniciar_por_la_api_solo_existe_en_demo(cliente):
    assert cliente.post("/api/kiosko/reiniciar-demo").status_code == 404


@pytest.mark.usefixtures("en_demo")
def test_reiniciar_por_la_api(cliente):
    respuesta = cliente.post("/api/kiosko/reiniciar-demo")
    assert respuesta.status_code == 200
    assert respuesta.json()["codigo_admin_hash"]
    assert len(cliente.get("/api/productos").json()) == len(CATALOGO)


@pytest.mark.usefixtures("en_demo")
def test_en_demo_el_codigo_de_admin_no_se_cambia(cliente):
    respuesta = cliente.put("/api/kiosko/codigo-admin", json={"hash": None})
    assert respuesta.status_code == 403
    assert "1234" in respuesta.json()["detail"]


@pytest.mark.usefixtures("en_demo")
def test_la_demo_no_pide_entrar_aunque_haya_google_o_clave(cliente, monkeypatch):
    monkeypatch.setattr(config, "google_client_id", "cliente.apps.googleusercontent.com")
    monkeypatch.setattr(config, "clave_acceso", "kiosco123")
    assert cliente.get("/api/productos").status_code == 200
