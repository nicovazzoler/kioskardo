import uuid
from datetime import UTC, datetime, timedelta
from typing import Annotated

import sentry_sdk
from fastapi import Depends, Header, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import config, requiere_sesion
from app.cuentas import PREFIJO_DISPOSITIVO, hashear_token
from app.db import obtener_sesion
from app.modelos import Dispositivo, Kiosko
from app.sesion import leer_token

SesionDep = Annotated[Session, Depends(obtener_sesion)]

# La lista de dispositivos muestra cuándo se usó cada uno: con una marca por hora alcanza.
CADA_CUANTO_MARCAR_USO = timedelta(hours=1)

SIN_SESION = HTTPException(401, "Hay que entrar de nuevo en este dispositivo")


def primer_kiosko_id(sesion: Session) -> uuid.UUID:
    kiosko_id = sesion.scalar(select(Kiosko.id).order_by(Kiosko.creado_en).limit(1))
    if kiosko_id is None:
        raise HTTPException(500, "No hay ningún kiosko creado. Correr: python -m app.semilla")
    return kiosko_id


def dispositivo_del_token(sesion: Session, token: str | None) -> Dispositivo | None:
    if not token or not token.startswith(PREFIJO_DISPOSITIVO):
        return None
    return sesion.scalar(select(Dispositivo).where(Dispositivo.token_hash == hashear_token(token)))


def kiosko_de_la_sesion(sesion: Session, token: str | None, es_lectura: bool = True) -> uuid.UUID:
    """El kiosko sale del token: el de un dispositivo vinculado o el firmado con CLAVE_ACCESO.
    Sin sesión (desarrollo, demo) se usa el primero.
    """
    if not requiere_sesion():
        return primer_kiosko_id(sesion)
    if token and token.startswith(PREFIJO_DISPOSITIVO):
        return _kiosko_del_dispositivo(sesion, token, es_lectura)
    kiosko_id = _kiosko_de_la_clave(sesion, token)
    if es_lectura and _de_baja(sesion, kiosko_id):
        raise SIN_SESION
    return kiosko_id


def _de_baja(sesion: Session, kiosko_id: uuid.UUID) -> bool:
    kiosko = sesion.get(Kiosko, kiosko_id)
    return kiosko is not None and kiosko.de_baja_en is not None


def _kiosko_del_dispositivo(sesion: Session, token: str, es_lectura: bool) -> uuid.UUID:
    dispositivo = dispositivo_del_token(sesion, token)
    if dispositivo is None:
        raise SIN_SESION
    # Desvinculado o con el local de baja, sube lo que vendió sin conexión pero ya no lee nada.
    bloqueado = dispositivo.desvinculado_en is not None or _de_baja(sesion, dispositivo.kiosko_id)
    if bloqueado and es_lectura:
        raise SIN_SESION
    ahora = datetime.now(UTC)
    if dispositivo.usado_en < ahora - CADA_CUANTO_MARCAR_USO:
        dispositivo.usado_en = ahora
        sesion.commit()
    return dispositivo.kiosko_id


def _kiosko_de_la_clave(sesion: Session, token: str | None) -> uuid.UUID:
    contenido = leer_token(token or "") if config.clave_acceso is not None else None
    if contenido is None:
        raise SIN_SESION
    # Los tokens de antes de que hubiera varios kioskos no lo traen: van al primero.
    if "kiosko" not in contenido:
        return primer_kiosko_id(sesion)
    try:
        kiosko_id = uuid.UUID(contenido["kiosko"])
    except (ValueError, TypeError) as error:
        raise SIN_SESION from error
    if sesion.get(Kiosko, kiosko_id) is None:
        raise SIN_SESION
    return kiosko_id


def token_del_pedido(authorization: str | None) -> str:
    return (authorization or "").removeprefix("Bearer ")


def obtener_kiosko_id(
    request: Request, sesion: SesionDep, authorization: Annotated[str | None, Header()] = None
) -> uuid.UUID:
    es_lectura = request.method == "GET"
    kiosko_id = kiosko_de_la_sesion(sesion, token_del_pedido(authorization), es_lectura)
    # Para saber de qué local es un error que llega a Sentry.
    sentry_sdk.set_tag("kiosko", str(kiosko_id))
    return kiosko_id


KioskoIdDep = Annotated[uuid.UUID, Depends(obtener_kiosko_id)]
