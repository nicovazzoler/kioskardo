"""Login con Google y dispositivos vinculados. Google se reemplaza por una verificación falsa:
la credencial es el nombre de la cuenta.
"""

import io
import json
import uuid
from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient

from app import avisos
from app.config import config
from app.main import app
from app.modelos import Dispositivo
from app.rutas import cuenta as rutas_cuenta


def crear_local(cliente, credencial="marcelo", nombre="Kiosco Lucho"):
    """Lo da de alta el admin y el dueño entra con Google: queda como miembro."""
    datos = {"credencial": "admin", "nombre": nombre, "email_duenio": f"{credencial}@ejemplo.com"}
    respuesta = cliente.post("/api/sistema/locales", json=datos)
    assert respuesta.status_code == 200, respuesta.text
    locales = cliente.post("/api/cuenta/google", json={"credencial": credencial}).json()["locales"]
    return next(local for local in locales if local["nombre"] == nombre)


def vincular(cliente, local, credencial="marcelo", nombre="Tablet del mostrador", uso="caja"):
    respuesta = cliente.post(
        "/api/cuenta/dispositivos",
        json={"credencial": credencial, "kiosko_id": local["id"], "nombre": nombre, "uso": uso},
    )
    assert respuesta.status_code == 200, respuesta.text
    datos = respuesta.json()
    return TestClient(app, headers={"Authorization": f"Bearer {datos['token']}"}), datos[
        "dispositivo"
    ]


def test_la_config_dice_como_se_entra(anonimo):
    assert anonimo.get("/api/config").json() == {
        "google_client_id": "cliente.apps.googleusercontent.com",
        "clave": False,
        "demo": False,
        "contacto": None,
        "sentry_dsn": None,
    }


def test_la_primera_vez_crea_el_usuario_sin_locales(anonimo):
    respuesta = anonimo.post("/api/cuenta/google", json={"credencial": "marcelo"})
    assert respuesta.status_code == 200
    assert respuesta.json() == {
        "usuario": {"nombre": "Marcelo", "email": "marcelo@ejemplo.com"},
        "locales": [],
        "admin": False,
        "solicitud": None,
    }


def test_una_credencial_que_no_verifica_da_401(anonimo):
    assert anonimo.post("/api/cuenta/google", json={"credencial": "trucha"}).status_code == 401


def pedir(cliente, credencial="marcelo", nombre="Kiosco Lucho", **otros):
    datos = {"credencial": credencial, "nombre": nombre, **otros}
    return cliente.post("/api/cuenta/solicitudes", json=datos)


def solicitudes(cliente):
    return cliente.post("/api/sistema/solicitudes/listar", json={"credencial": "admin"}).json()


def test_pedir_un_local_no_lo_abre_hasta_que_lo_aprueba_el_admin(anonimo):
    respuesta = pedir(anonimo, nombre="  Kiosco   Lucho ", direccion="")
    assert respuesta.status_code == 200, respuesta.text
    cuenta = respuesta.json()
    assert cuenta["locales"] == []
    assert cuenta["solicitud"] == {"nombre": "Kiosco Lucho", "direccion": None}

    [solicitud] = solicitudes(anonimo)
    assert (solicitud["nombre"], solicitud["email"], solicitud["persona"]) == (
        "Kiosco Lucho",
        "marcelo@ejemplo.com",
        "Marcelo",
    )
    aprobar = f"/api/sistema/solicitudes/{solicitud['id']}/aprobar"
    local = anonimo.post(aprobar, json={"credencial": "admin"}).json()
    assert local["duenios"] == ["marcelo@ejemplo.com"]

    cuenta = anonimo.post("/api/cuenta/google", json={"credencial": "marcelo"}).json()
    assert [(x["nombre"], x["rol"]) for x in cuenta["locales"]] == [("Kiosco Lucho", "duenio")]
    assert cuenta["solicitud"] is None
    assert solicitudes(anonimo) == []


def test_pedir_de_nuevo_actualiza_la_misma_solicitud(anonimo):
    pedir(anonimo, nombre="Kiosco Lucho")
    pedir(anonimo, nombre="Kiosco Lucho II")
    assert [s["nombre"] for s in solicitudes(anonimo)] == ["Kiosco Lucho II"]


def test_cada_pedido_nuevo_avisa_al_admin_con_el_nombre_del_local(anonimo, monkeypatch):
    avisos = []
    monkeypatch.setattr(rutas_cuenta, "avisar_pedido", lambda *args: avisos.append(args))
    pedir(anonimo, credencial="marcelo", nombre="Kiosco Lucho")
    pedir(anonimo, credencial="marcelo", nombre="Kiosco Lucho II")
    pedir(anonimo, credencial="ana", nombre="Almacén Ana")
    assert avisos == [("Kiosco Lucho", 1), ("Almacén Ana", 2)]


def test_el_aviso_va_a_telegram_sin_datos_de_la_persona(monkeypatch):
    enviados = []
    monkeypatch.setattr(config, "telegram_token", "123:abc")
    monkeypatch.setattr(config, "telegram_chat_id", "42")
    monkeypatch.setattr(
        avisos.urllib.request, "urlopen", lambda p, timeout: enviados.append(p) or io.BytesIO()
    )
    avisos.avisar_pedido("Kiosco Lucho", 2)
    [pedido] = enviados
    assert pedido.full_url == "https://api.telegram.org/bot123:abc/sendMessage"
    cuerpo = json.loads(pedido.data)
    assert cuerpo["chat_id"] == "42"
    assert "Kiosco Lucho" in cuerpo["text"] and "@" not in cuerpo["text"]


def test_si_telegram_falla_el_pedido_igual_queda(anonimo, monkeypatch):
    monkeypatch.setattr(config, "telegram_token", "123:abc")
    monkeypatch.setattr(config, "telegram_chat_id", "42")

    def caido(pedido, timeout):
        raise OSError("sin red")

    monkeypatch.setattr(avisos.urllib.request, "urlopen", caido)
    assert pedir(anonimo).status_code == 200
    assert [s["nombre"] for s in solicitudes(anonimo)] == ["Kiosco Lucho"]


def test_descartar_borra_la_solicitud_sin_abrir_nada(anonimo):
    pedir(anonimo)
    [solicitud] = solicitudes(anonimo)
    descartar = f"/api/sistema/solicitudes/{solicitud['id']}/descartar"
    assert anonimo.post(descartar, json={"credencial": "admin"}).status_code == 204
    cuenta = anonimo.post("/api/cuenta/google", json={"credencial": "marcelo"}).json()
    assert (cuenta["locales"], cuenta["solicitud"]) == ([], None)


def test_con_alta_automatica_el_local_se_abre_al_pedirlo(anonimo, monkeypatch):
    monkeypatch.setattr(config, "alta_automatica", True)
    cuenta = pedir(anonimo).json()
    assert [(x["nombre"], x["rol"]) for x in cuenta["locales"]] == [("Kiosco Lucho", "duenio")]
    assert cuenta["solicitud"] is None


def test_quien_ya_tiene_un_local_no_puede_pedir_otro(anonimo):
    crear_local(anonimo)
    assert pedir(anonimo, nombre="Kiosco Lucho 2").status_code == 409
    assert solicitudes(anonimo) == []


def test_un_encargado_igual_puede_pedir_su_propio_local(anonimo):
    local = crear_local(anonimo, credencial="dueno")
    cliente_dueno, _ = vincular(anonimo, local, credencial="dueno")
    invitar = {"credencial": "dueno", "email": "marcelo@ejemplo.com"}
    assert cliente_dueno.post("/api/miembros/encargados", json=invitar).status_code == 200
    assert pedir(anonimo, nombre="El mío").json()["solicitud"]["nombre"] == "El mío"


def test_las_solicitudes_son_solo_para_los_admins(anonimo):
    pedir(anonimo)
    [solicitud] = solicitudes(anonimo)
    ajeno = {"credencial": "marcelo"}
    assert anonimo.post("/api/sistema/solicitudes/listar", json=ajeno).status_code == 403
    for accion in ("aprobar", "descartar"):
        url = f"/api/sistema/solicitudes/{solicitud['id']}/{accion}"
        assert anonimo.post(url, json=ajeno).status_code == 403


def test_el_admin_da_de_alta_un_local_y_el_duenio_lo_ve_al_entrar(anonimo):
    datos = {"credencial": "admin", "nombre": "Kiosco Lucho", "email_duenio": "Marcelo@Ejemplo.com"}
    creado = anonimo.post("/api/sistema/locales", json=datos).json()
    assert (creado["duenios"], creado["invitados"]) == ([], ["marcelo@ejemplo.com"])

    cuenta = anonimo.post("/api/cuenta/google", json={"credencial": "marcelo"}).json()
    assert [(x["nombre"], x["rol"], x["dispositivos"]) for x in cuenta["locales"]] == [
        ("Kiosco Lucho", "duenio", 0)
    ]
    listado = anonimo.post("/api/sistema/locales/listar", json={"credencial": "admin"}).json()
    lucho = next(local for local in listado if local["nombre"] == "Kiosco Lucho")
    assert (lucho["duenios"], lucho["invitados"]) == (["marcelo@ejemplo.com"], [])


def test_si_el_duenio_ya_tiene_cuenta_queda_como_miembro_en_el_acto(anonimo):
    anonimo.post("/api/cuenta/google", json={"credencial": "marcelo"})
    datos = {"credencial": "admin", "nombre": "Kiosco Lucho", "email_duenio": "marcelo@ejemplo.com"}
    assert anonimo.post("/api/sistema/locales", json=datos).json()["duenios"] == [
        "marcelo@ejemplo.com"
    ]


def test_el_panel_del_sistema_es_solo_para_los_admins(anonimo):
    datos = {"credencial": "marcelo", "nombre": "Propio", "email_duenio": "marcelo@ejemplo.com"}
    assert anonimo.post("/api/sistema/locales", json=datos).status_code == 403
    assert (
        anonimo.post("/api/sistema/locales/listar", json={"credencial": "marcelo"}).status_code
        == 403
    )
    assert anonimo.post("/api/cuenta/google", json={"credencial": "admin"}).json()["admin"] is True
    assert anonimo.post("/api/cuenta/google", json={"credencial": "otro"}).json()["admin"] is True


def test_un_dispositivo_vinculado_usa_su_local(anonimo):
    local = crear_local(anonimo)
    tablet, dispositivo = vincular(anonimo, local)
    assert dispositivo["este"] is True
    assert tablet.get("/api/kiosko").json()["nombre"] == "Kiosco Lucho"
    assert tablet.get("/api/productos").json() == []
    assert [(d["nombre"], d["este"]) for d in tablet.get("/api/dispositivos").json()] == [
        ("Tablet del mostrador", True)
    ]


def test_sin_token_o_con_uno_que_no_existe_no_se_entra(anonimo):
    assert anonimo.get("/api/productos").status_code == 401
    falso = TestClient(app, headers={"Authorization": "Bearer d1.no-existe"})
    assert falso.get("/api/productos").status_code == 401


def test_no_se_vincula_a_un_local_ajeno(anonimo):
    local = crear_local(anonimo, credencial="marcelo")
    respuesta = anonimo.post(
        "/api/cuenta/dispositivos",
        json={"credencial": "otro", "kiosko_id": local["id"], "nombre": "Celu", "uso": "caja"},
    )
    assert respuesta.status_code == 404


def test_un_desvinculado_sube_lo_pendiente_pero_ya_no_lee(anonimo):
    local = crear_local(anonimo)
    tablet, _ = vincular(anonimo, local)
    celu, del_celu = vincular(anonimo, local, nombre="Celu de Ana", uso="escaner")

    assert tablet.post(f"/api/dispositivos/{del_celu['id']}/desvincular").status_code == 200
    assert celu.get("/api/productos").status_code == 401
    producto = {"nombre": "Vendido sin conexión", "precio_venta": 100}
    assert celu.put(f"/api/productos/{uuid.uuid4()}", json=producto).status_code == 200
    assert [d["nombre"] for d in tablet.get("/api/dispositivos").json()] == ["Tablet del mostrador"]


def test_no_se_desvincula_un_dispositivo_de_otro_local(anonimo):
    tablet, _ = vincular(anonimo, crear_local(anonimo, credencial="marcelo"))
    _, ajeno = vincular(anonimo, crear_local(anonimo, credencial="jose"), credencial="jose")
    assert tablet.post(f"/api/dispositivos/{ajeno['id']}/desvincular").status_code == 404


def test_cambiar_el_uso_de_este_dispositivo(anonimo):
    tablet, _ = vincular(anonimo, crear_local(anonimo))
    respuesta = tablet.put("/api/dispositivos/este", json={"nombre": "Tablet", "uso": "pantalla"})
    assert respuesta.status_code == 200
    assert respuesta.json()["uso"] == "pantalla"


def test_el_uso_se_marca_a_lo_sumo_una_vez_por_hora(anonimo, sesion):
    tablet, dispositivo = vincular(anonimo, crear_local(anonimo))
    guardado = sesion.get(Dispositivo, uuid.UUID(dispositivo["id"]))
    guardado.usado_en = datetime.now(UTC) - timedelta(days=2)
    sesion.flush()
    tablet.get("/api/productos")
    sesion.refresh(guardado)
    assert guardado.usado_en > datetime.now(UTC) - timedelta(minutes=1)
