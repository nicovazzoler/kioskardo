"""Dueños y encargados de un local. Google se reemplaza por una verificación falsa: la credencial
"x" es la cuenta x@ejemplo.com.
"""

import pytest

from tests.test_cuenta import crear_local, vincular


@pytest.fixture
def tablet(anonimo):
    """La caja de Kiosco Lucho, vinculada por su dueño Marcelo."""
    local = crear_local(anonimo)
    cliente, _ = vincular(anonimo, local)
    return cliente


def sumar(tablet, email, credencial="marcelo"):
    return tablet.post("/api/miembros/encargados", json={"credencial": credencial, "email": email})


def quitar(tablet, email, credencial="marcelo"):
    datos = {"credencial": credencial, "email": email}
    return tablet.post("/api/miembros/encargados/quitar", json=datos)


def test_lista_al_duenio(tablet):
    assert tablet.get("/api/miembros").json() == [
        {"email": "marcelo@ejemplo.com", "nombre": "Marcelo", "rol": "duenio", "pendiente": False}
    ]


def test_una_cuenta_que_no_entro_nunca_queda_invitada_y_entra_como_encargada(anonimo, tablet):
    respuesta = sumar(tablet, " Ana@Ejemplo.com ")
    assert respuesta.status_code == 200, respuesta.text
    assert respuesta.json()[-1] == {
        "email": "ana@ejemplo.com",
        "nombre": None,
        "rol": "encargado",
        "pendiente": True,
    }

    locales = anonimo.post("/api/cuenta/google", json={"credencial": "ana"}).json()["locales"]
    assert [(local["nombre"], local["rol"]) for local in locales] == [("Kiosco Lucho", "encargado")]
    assert tablet.get("/api/miembros").json()[-1]["pendiente"] is False


def test_una_cuenta_que_ya_entro_queda_encargada_en_el_acto(anonimo, tablet):
    anonimo.post("/api/cuenta/google", json={"credencial": "ana"})
    assert sumar(tablet, "ana@ejemplo.com").json()[-1] == {
        "email": "ana@ejemplo.com",
        "nombre": "Ana",
        "rol": "encargado",
        "pendiente": False,
    }


def test_no_se_suma_dos_veces(tablet):
    sumar(tablet, "ana@ejemplo.com")
    assert sumar(tablet, "ana@ejemplo.com").status_code == 409
    assert sumar(tablet, "marcelo@ejemplo.com").status_code == 409


def test_un_encargado_no_suma_ni_quita_encargados(anonimo, tablet):
    anonimo.post("/api/cuenta/google", json={"credencial": "ana"})
    sumar(tablet, "ana@ejemplo.com")
    assert sumar(tablet, "juan@ejemplo.com", credencial="ana").status_code == 403
    assert quitar(tablet, "ana@ejemplo.com", credencial="ana").status_code == 403


def test_una_credencial_vencida_da_403_y_no_desconecta_el_dispositivo(tablet):
    respuesta = sumar(tablet, "ana@ejemplo.com", credencial="trucha")
    assert respuesta.status_code == 403
    assert "confirmá de nuevo" in respuesta.json()["detail"]
    assert tablet.get("/api/miembros").status_code == 200


def test_una_cuenta_de_otro_local_no_cambia_nada(anonimo, tablet):
    crear_local(anonimo, credencial="jose", nombre="Almacén Don José")
    assert sumar(tablet, "ana@ejemplo.com", credencial="jose").status_code == 403


def test_quitar_un_encargado_o_una_invitacion(anonimo, tablet):
    anonimo.post("/api/cuenta/google", json={"credencial": "ana"})
    sumar(tablet, "ana@ejemplo.com")
    sumar(tablet, "juan@ejemplo.com")

    assert quitar(tablet, "ana@ejemplo.com").status_code == 200
    respuesta = quitar(tablet, "juan@ejemplo.com")
    assert [m["email"] for m in respuesta.json()] == ["marcelo@ejemplo.com"]

    locales = anonimo.post("/api/cuenta/google", json={"credencial": "ana"}).json()["locales"]
    assert locales == []


def test_el_duenio_no_se_quita_y_lo_que_no_esta_da_404(tablet):
    assert quitar(tablet, "marcelo@ejemplo.com").status_code == 409
    assert quitar(tablet, "nadie@ejemplo.com").status_code == 404


def test_sin_token_de_un_local_no_se_ve_la_lista(anonimo):
    crear_local(anonimo)
    assert anonimo.get("/api/miembros").status_code == 401
