import uuid
from typing import Annotated

from fastapi import Depends, Header, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import config
from app.db import obtener_sesion
from app.modelos import Kiosko
from app.sesion import leer_token

SesionDep = Annotated[Session, Depends(obtener_sesion)]


def primer_kiosko_id(sesion: Session) -> uuid.UUID:
    kiosko_id = sesion.scalar(select(Kiosko.id).order_by(Kiosko.creado_en).limit(1))
    if kiosko_id is None:
        raise HTTPException(500, "No hay ningún kiosko creado. Correr: python -m app.semilla")
    return kiosko_id


def kiosko_de_la_sesion(sesion: Session, token: str | None) -> uuid.UUID:
    """El kiosko va en el token. Sin CLAVE_ACCESO (desarrollo y demo) no hay token y se usa el
    primero; los tokens de antes de que hubiera varios kioskos no lo traen y también van al primero.
    """
    if config.clave_acceso is None:
        return primer_kiosko_id(sesion)
    contenido = leer_token(token or "")
    if contenido is None:
        raise HTTPException(401, "Hay que ingresar la clave del kiosco")
    if "kiosko" not in contenido:
        return primer_kiosko_id(sesion)
    try:
        kiosko_id = uuid.UUID(contenido["kiosko"])
    except (ValueError, TypeError) as error:
        raise HTTPException(401, "Hay que ingresar la clave del kiosco") from error
    if sesion.get(Kiosko, kiosko_id) is None:
        raise HTTPException(401, "Hay que ingresar la clave del kiosco")
    return kiosko_id


def obtener_kiosko_id(
    sesion: SesionDep, authorization: Annotated[str | None, Header()] = None
) -> uuid.UUID:
    return kiosko_de_la_sesion(sesion, (authorization or "").removeprefix("Bearer "))


KioskoIdDep = Annotated[uuid.UUID, Depends(obtener_kiosko_id)]
