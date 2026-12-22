"""Entrar con Google, abrir el primer local y vincular este dispositivo. No llevan token: cada
pedido trae la credencial de Google, que dura una hora. Los demás locales los da de alta el admin
del sistema (rutas/sistema.py).
"""

import uuid

from fastapi import APIRouter, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import es_admin
from app.cuentas import nuevo_token_de_dispositivo, verificar_google
from app.esquemas import (
    ConGoogle,
    CuentaLeer,
    DispositivoLeer,
    DispositivoVinculado,
    DispositivoVincular,
    LocalAbrir,
    LocalLeer,
)
from app.kiosko import SesionDep
from app.modelos import Dispositivo, Invitacion, Kiosko, Miembro, Rol, Usuario

router = APIRouter(prefix="/api/cuenta", tags=["cuenta"])


def usuario_de(sesion: Session, credencial: str) -> Usuario:
    """El de esa cuenta de Google; la primera vez lo crea. Acepta las invitaciones a su email."""
    cuenta = verificar_google(credencial)
    usuario = sesion.scalar(select(Usuario).where(Usuario.google_sub == cuenta.sub))
    if usuario is None:
        usuario = Usuario(google_sub=cuenta.sub)
        sesion.add(usuario)
    usuario.email = cuenta.email.lower()
    usuario.nombre = cuenta.nombre
    sesion.flush()
    for invitacion in sesion.scalars(select(Invitacion).where(Invitacion.email == usuario.email)):
        if sesion.get(Miembro, (usuario.id, invitacion.kiosko_id)) is None:
            sesion.add(
                Miembro(usuario_id=usuario.id, kiosko_id=invitacion.kiosko_id, rol=invitacion.rol)
            )
        sesion.delete(invitacion)
    sesion.flush()
    return usuario


def locales_de(sesion: Session, usuario: Usuario) -> list[LocalLeer]:
    activos = (
        select(func.count())
        .where(Dispositivo.kiosko_id == Kiosko.id, Dispositivo.desvinculado_en.is_(None))
        .scalar_subquery()
    )
    filas = sesion.execute(
        select(Kiosko, Miembro.rol, activos)
        .join(Miembro, Miembro.kiosko_id == Kiosko.id)
        .where(Miembro.usuario_id == usuario.id, Kiosko.de_baja_en.is_(None))
        .order_by(Kiosko.creado_en)
    ).all()
    return [
        LocalLeer(id=k.id, nombre=k.nombre, direccion=k.direccion, rol=rol, dispositivos=n)
        for k, rol, n in filas
    ]


@router.post("/google")
def entrar(datos: ConGoogle, sesion: SesionDep) -> CuentaLeer:
    usuario = usuario_de(sesion, datos.credencial)
    sesion.commit()
    return CuentaLeer(
        usuario=usuario, locales=locales_de(sesion, usuario), admin=es_admin(usuario.email)
    )


@router.post("/locales")
def abrir_local(datos: LocalAbrir, sesion: SesionDep) -> CuentaLeer:
    """Cada cuenta abre un local sola; más, los da de alta el admin. Uno de baja también cuenta."""
    usuario = usuario_de(sesion, datos.credencial)
    propios = sesion.scalar(
        select(func.count()).where(Miembro.usuario_id == usuario.id, Miembro.rol == Rol.DUENIO)
    )
    if propios and not es_admin(usuario.email):
        raise HTTPException(409, "Tu cuenta ya tiene un local. Para abrir otro, escribinos.")

    kiosko = Kiosko(nombre=datos.nombre, direccion=datos.direccion)
    sesion.add(kiosko)
    sesion.flush()
    sesion.add(Miembro(usuario_id=usuario.id, kiosko_id=kiosko.id, rol=Rol.DUENIO))
    sesion.commit()
    return CuentaLeer(
        usuario=usuario, locales=locales_de(sesion, usuario), admin=es_admin(usuario.email)
    )


@router.post("/dispositivos")
def vincular_dispositivo(datos: DispositivoVincular, sesion: SesionDep) -> DispositivoVinculado:
    usuario = usuario_de(sesion, datos.credencial)
    kiosko = sesion.get(Kiosko, datos.kiosko_id)
    miembro = sesion.get(Miembro, (usuario.id, datos.kiosko_id))
    if miembro is None or kiosko is None or kiosko.de_baja_en is not None:
        raise HTTPException(404, "Local no encontrado")
    token, token_hash = nuevo_token_de_dispositivo()
    dispositivo = Dispositivo(
        id=uuid.uuid4(),
        kiosko_id=datos.kiosko_id,
        usuario_id=usuario.id,
        nombre=datos.nombre,
        uso=datos.uso,
        token_hash=token_hash,
    )
    sesion.add(dispositivo)
    sesion.commit()
    sesion.refresh(dispositivo)
    leido = DispositivoLeer.model_validate(dispositivo).model_copy(update={"este": True})
    return DispositivoVinculado(token=token, dispositivo=leido)
