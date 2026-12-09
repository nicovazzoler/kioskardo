"""Dar de baja un local desde el panel del sistema. Google se reemplaza por una verificación falsa:
la credencial "x" es la cuenta x@ejemplo.com, y "admin" es la del sistema.
"""

import uuid

import pytest

from tests.test_cuenta import crear_local, vincular


@pytest.fixture
def local(anonimo):
    return crear_local(anonimo)


def baja(cliente, local, credencial="admin"):
    return cliente.post(f"/api/sistema/locales/{local['id']}/baja", json={"credencial": credencial})


def reactivar(cliente, local):
    return cliente.post(
        f"/api/sistema/locales/{local['id']}/reactivar", json={"credencial": "admin"}
    )


def locales_de_marcelo(cliente):
    return cliente.post("/api/cuenta/google", json={"credencial": "marcelo"}).json()["locales"]


def test_de_baja_el_dispositivo_sube_lo_pendiente_pero_no_lee(anonimo, local):
    tablet, _ = vincular(anonimo, local)
    respuesta = baja(anonimo, local)
    assert respuesta.status_code == 200
    assert respuesta.json()["de_baja_en"] is not None

    assert tablet.get("/api/productos").status_code == 401
    empleado = {"nombre": "Juan", "activo": True}
    assert tablet.put(f"/api/empleados/{uuid.uuid4()}", json=empleado).status_code == 200


def test_de_baja_el_duenio_no_lo_ve_ni_vincula(anonimo, local):
    baja(anonimo, local)
    assert locales_de_marcelo(anonimo) == []
    respuesta = anonimo.post(
        "/api/cuenta/dispositivos",
        json={"credencial": "marcelo", "kiosko_id": local["id"], "nombre": "Caja", "uso": "caja"},
    )
    assert respuesta.status_code == 404


def test_reactivar_lo_devuelve_con_sus_dispositivos(anonimo, local):
    tablet, _ = vincular(anonimo, local)
    baja(anonimo, local)
    respuesta = reactivar(anonimo, local)
    assert respuesta.json()["de_baja_en"] is None
    assert tablet.get("/api/productos").status_code == 200
    assert [local["nombre"] for local in locales_de_marcelo(anonimo)] == ["Kiosco Lucho"]


def test_dar_de_baja_dos_veces_guarda_la_primera_fecha(anonimo, local):
    primera = baja(anonimo, local).json()["de_baja_en"]
    assert baja(anonimo, local).json()["de_baja_en"] == primera


def test_solo_el_admin_da_de_baja(anonimo, local):
    assert baja(anonimo, local, credencial="marcelo").status_code == 403
    assert (
        anonimo.post(
            f"/api/sistema/locales/{uuid.uuid4()}/baja", json={"credencial": "admin"}
        ).status_code
        == 404
    )
