"""Dueños y encargados de un local. Los cambia solo un dueño, confirmando con su cuenta de
Google: el token del dispositivo no alcanza porque la tablet del mostrador la usa cualquiera.
"""

import uuid

from fastapi import APIRouter, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.esquemas import MiembroCambiar, MiembroLeer
from app.kiosko import KioskoIdDep, SesionDep
from app.modelos import Invitacion, Miembro, Rol, Usuario
from app.rutas.cuenta import usuario_de

router = APIRouter(prefix="/api/miembros", tags=["miembros"])


def listar(sesion: Session, kiosko_id: uuid.UUID) -> list[MiembroLeer]:
    filas = sesion.execute(
        select(Usuario, Miembro.rol)
        .join(Miembro, Miembro.usuario_id == Usuario.id)
        .where(Miembro.kiosko_id == kiosko_id)
        .order_by(Miembro.rol, Miembro.creado_en)
    )
    miembros = [
        MiembroLeer(email=u.email, nombre=u.nombre, rol=rol, pendiente=False) for u, rol in filas
    ]
    invitaciones = sesion.scalars(
        select(Invitacion).where(Invitacion.kiosko_id == kiosko_id).order_by(Invitacion.creado_en)
    )
    return miembros + [
        MiembroLeer(email=i.email, nombre=None, rol=i.rol, pendiente=True) for i in invitaciones
    ]


def exigir_duenio(sesion: Session, credencial: str, kiosko_id: uuid.UUID) -> None:
    try:
        usuario = usuario_de(sesion, credencial)
    except HTTPException as error:
        # Con un 401 la pantalla pediría entrar de nuevo, y el dispositivo sigue vinculado.
        if error.status_code != 401:
            raise
        raise HTTPException(403, "Google no confirmó la cuenta: confirmá de nuevo") from error
    miembro = sesion.get(Miembro, (usuario.id, kiosko_id))
    if miembro is None or miembro.rol != Rol.DUENIO:
        raise HTTPException(403, "Solo el dueño del local puede cambiar los encargados")


def miembro_con_email(sesion: Session, email: str, kiosko_id: uuid.UUID) -> Miembro | None:
    return sesion.scalar(
        select(Miembro)
        .join(Usuario, Usuario.id == Miembro.usuario_id)
        .where(Miembro.kiosko_id == kiosko_id, Usuario.email == email)
    )


@router.get("")
def listar_miembros(sesion: SesionDep, kiosko_id: KioskoIdDep) -> list[MiembroLeer]:
    """Primero los dueños, después los encargados y al final las invitaciones sin usar."""
    return listar(sesion, kiosko_id)


@router.post("/encargados")
def sumar_encargado(
    datos: MiembroCambiar, sesion: SesionDep, kiosko_id: KioskoIdDep
) -> list[MiembroLeer]:
    """Si esa cuenta ya entró alguna vez queda como encargado en el acto; si no, invitada."""
    exigir_duenio(sesion, datos.credencial, kiosko_id)
    if miembro_con_email(sesion, datos.email, kiosko_id) is not None:
        raise HTTPException(409, "Esa cuenta ya es parte del local")
    if sesion.get(Invitacion, (datos.email, kiosko_id)) is not None:
        raise HTTPException(409, "Esa cuenta ya está invitada")
    usuario = sesion.scalar(select(Usuario).where(Usuario.email == datos.email))
    if usuario is not None:
        sesion.add(Miembro(usuario_id=usuario.id, kiosko_id=kiosko_id, rol=Rol.ENCARGADO))
    else:
        sesion.add(Invitacion(email=datos.email, kiosko_id=kiosko_id, rol=Rol.ENCARGADO))
    sesion.commit()
    return listar(sesion, kiosko_id)


@router.post("/encargados/quitar")
def quitar_encargado(
    datos: MiembroCambiar, sesion: SesionDep, kiosko_id: KioskoIdDep
) -> list[MiembroLeer]:
    """Los dispositivos que vinculó siguen vinculados: son del local, no de la persona."""
    exigir_duenio(sesion, datos.credencial, kiosko_id)
    miembro = miembro_con_email(sesion, datos.email, kiosko_id)
    invitacion = sesion.get(Invitacion, (datos.email, kiosko_id))
    quitado = miembro or invitacion
    if quitado is None:
        raise HTTPException(404, "Esa cuenta no es parte del local")
    if quitado.rol != Rol.ENCARGADO:
        raise HTTPException(409, "Un dueño no se quita desde acá")
    sesion.delete(quitado)
    sesion.commit()
    return listar(sesion, kiosko_id)
