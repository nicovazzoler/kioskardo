import os
import uuid
from contextlib import contextmanager

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app import sesion as modulo_sesion
from app.config import config
from app.cuentas import CuentaGoogle
from app.db import Base, obtener_sesion
from app.main import app
from app.modelos import Kiosko
from app.rutas import cuenta

URL_TEST = os.environ.get(
    "TEST_DATABASE_URL",
    "postgresql+psycopg://kioskardo:kioskardo@localhost:5432/kioskardo_test",
)
engine = create_engine(URL_TEST)


@pytest.fixture(autouse=True)
def sin_clave(monkeypatch):
    # Una CLAVE_ACCESO en el .env de desarrollo no tiene que romper los tests que no la prueban.
    monkeypatch.setattr(config, "clave_acceso", None)
    monkeypatch.setattr(config, "google_client_id", None)
    monkeypatch.setattr(config, "admin_emails", None)
    monkeypatch.setattr(config, "contacto_email", None)
    monkeypatch.setattr(config, "telegram_token", None)


@pytest.fixture
def con_clave(monkeypatch):
    monkeypatch.setattr(config, "clave_acceso", "kiosco123")
    monkeypatch.setattr(modulo_sesion.time, "sleep", lambda _: None)


@pytest.fixture(scope="session")
def tablas():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    yield


@pytest.fixture
def sesion(tablas):
    # Cada test corre dentro de una transacción que se deshace al final: la base queda limpia.
    # Los commit() del código pasan a ser savepoints dentro de esa transacción.
    conexion = engine.connect()
    transaccion = conexion.begin()
    sesion = Session(bind=conexion, join_transaction_mode="create_savepoint")
    yield sesion
    sesion.close()
    transaccion.rollback()
    conexion.close()


@pytest.fixture
def kiosko(sesion):
    kiosko = Kiosko(nombre="Kiosko de prueba")
    sesion.add(kiosko)
    sesion.flush()
    return kiosko


@pytest.fixture
def cliente(sesion, kiosko):
    app.dependency_overrides[obtener_sesion] = lambda: sesion
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def caja(cliente):
    """Una caja abierta con $10.000 de efectivo inicial."""
    respuesta = cliente.put(f"/api/cajas/{uuid.uuid4()}", json={"monto_inicial": 1000000})
    assert respuesta.status_code == 200, respuesta.text
    return respuesta.json()


@pytest.fixture
def entrar(cliente):
    # Con el `with`, todas las conexiones del test comparten un event loop, como en el servidor.
    with cliente:

        @contextmanager
        def conectar(rol, token=None):
            with cliente.websocket_connect("/api/vivo") as ws:
                ws.send_json({"tipo": "hola", "rol": rol, "token": token})
                # Después de la bienvenida el servidor ya lo tiene en la sala: no hay carreras.
                assert ws.receive_json()["tipo"] == "cajas"
                yield ws

        yield conectar


@pytest.fixture
def con_google(monkeypatch):
    monkeypatch.setattr(config, "google_client_id", "cliente.apps.googleusercontent.com")
    monkeypatch.setattr(config, "admin_emails", "admin@ejemplo.com, Otro@Ejemplo.com")

    def verificar(credencial):
        if credencial == "trucha":
            raise HTTPException(401, "No se pudo verificar la cuenta de Google")
        return CuentaGoogle(
            sub=f"sub-{credencial}", email=f"{credencial}@ejemplo.com", nombre=credencial.title()
        )

    monkeypatch.setattr(cuenta, "verificar_google", verificar)


@pytest.fixture
def anonimo(cliente, con_google):
    return cliente
