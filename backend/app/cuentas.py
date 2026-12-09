"""Login con Google para dueños y encargados, y los tokens de los dispositivos vinculados."""

import hashlib
import secrets
from dataclasses import dataclass

from fastapi import HTTPException
from google.auth.transport import requests as transporte_google
from google.oauth2 import id_token

from app.config import config

# Distingue los tokens de dispositivo de los firmados con CLAVE_ACCESO.
PREFIJO_DISPOSITIVO = "d1."


@dataclass
class CuentaGoogle:
    sub: str
    email: str
    nombre: str


def verificar_google(credencial: str) -> CuentaGoogle:
    """La credencial es el token que Google le da al navegador: se verifica su firma con las
    claves públicas de Google y que sea para este cliente OAuth.
    """
    if config.google_client_id is None:
        raise HTTPException(404, "Este servidor no usa login con Google")
    try:
        datos = id_token.verify_oauth2_token(
            credencial, transporte_google.Request(), config.google_client_id
        )
    except ValueError as error:
        raise HTTPException(401, "No se pudo verificar la cuenta de Google") from error
    if not datos.get("email_verified"):
        raise HTTPException(401, "La cuenta de Google no tiene el email verificado")
    return CuentaGoogle(datos["sub"], datos["email"], datos.get("name") or datos["email"])


def nuevo_token_de_dispositivo() -> tuple[str, str]:
    """El token y su hash. El token va al dispositivo y no se guarda en ningún lado."""
    token = PREFIJO_DISPOSITIVO + secrets.token_urlsafe(32)
    return token, hashear_token(token)


def hashear_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()
