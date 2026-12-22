"""Panel del sistema: solo para los emails de ADMIN_EMAILS. Da de alta los locales que piden las
cuentas, o los crea con el email del dueño, que los ve apenas entra con Google.
"""

import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import es_admin
from app.esquemas import ConGoogle, LocalCrear, LocalDelSistema, SolicitudDelSistema
from app.kiosko import SesionDep
from app.modelos import Dispositivo, Invitacion, Kiosko, Miembro, Rol, SolicitudAlta, Usuario
from app.rutas.cuenta import abrir_local, usuario_de

router = APIRouter(prefix="/api/sistema", tags=["sistema"])


def exigir_admin(sesion: Session, credencial: str) -> None:
    if not es_admin(usuario_de(sesion, credencial).email):
        raise HTTPException(403, "Solo para el admin del sistema")


def describir(sesion: Session, kiosko: Kiosko) -> LocalDelSistema:
    duenios = sesion.scalars(
        select(Usuario.email)
        .join(Miembro, Miembro.usuario_id == Usuario.id)
        .where(Miembro.kiosko_id == kiosko.id, Miembro.rol == Rol.DUENIO)
    )
    invitados = sesion.scalars(select(Invitacion.email).where(Invitacion.kiosko_id == kiosko.id))
    activos = select(Dispositivo).where(
        Dispositivo.kiosko_id == kiosko.id, Dispositivo.desvinculado_en.is_(None)
    )
    return LocalDelSistema(
        id=kiosko.id,
        nombre=kiosko.nombre,
        direccion=kiosko.direccion,
        duenios=list(duenios),
        invitados=list(invitados),
        dispositivos=sesion.scalar(select(func.count()).select_from(activos.subquery())),
        usado_en=sesion.scalar(
            select(func.max(Dispositivo.usado_en)).where(Dispositivo.kiosko_id == kiosko.id)
        ),
        creado_en=kiosko.creado_en,
        de_baja_en=kiosko.de_baja_en,
    )


# POST y no GET: la credencial de Google viaja en el cuerpo, no en la URL.
@router.post("/locales/listar")
def listar_locales(datos: ConGoogle, sesion: SesionDep) -> list[LocalDelSistema]:
    exigir_admin(sesion, datos.credencial)
    kioskos = sesion.scalars(select(Kiosko).order_by(Kiosko.creado_en.desc()))
    return [describir(sesion, kiosko) for kiosko in kioskos]


@router.post("/locales")
def crear_local(datos: LocalCrear, sesion: SesionDep) -> LocalDelSistema:
    exigir_admin(sesion, datos.credencial)
    kiosko = Kiosko(nombre=datos.nombre, direccion=datos.direccion)
    sesion.add(kiosko)
    sesion.flush()
    duenio = sesion.scalar(select(Usuario).where(Usuario.email == datos.email_duenio))
    if duenio is not None:
        sesion.add(Miembro(usuario_id=duenio.id, kiosko_id=kiosko.id, rol=Rol.DUENIO))
    else:
        sesion.add(Invitacion(email=datos.email_duenio, kiosko_id=kiosko.id, rol=Rol.DUENIO))
    sesion.commit()
    sesion.refresh(kiosko)
    return describir(sesion, kiosko)


def local_del_sistema(sesion: Session, kiosko_id: uuid.UUID) -> Kiosko:
    kiosko = sesion.get(Kiosko, kiosko_id)
    if kiosko is None:
        raise HTTPException(404, "Local no encontrado")
    return kiosko


@router.post("/locales/{kiosko_id}/baja")
def dar_de_baja(kiosko_id: uuid.UUID, datos: ConGoogle, sesion: SesionDep) -> LocalDelSistema:
    """Sus dispositivos suben lo pendiente y después piden entrar; sus cuentas ya no lo ven."""
    exigir_admin(sesion, datos.credencial)
    kiosko = local_del_sistema(sesion, kiosko_id)
    if kiosko.de_baja_en is None:
        kiosko.de_baja_en = datetime.now(UTC)
        sesion.commit()
    return describir(sesion, kiosko)


@router.post("/locales/{kiosko_id}/reactivar")
def reactivar(kiosko_id: uuid.UUID, datos: ConGoogle, sesion: SesionDep) -> LocalDelSistema:
    exigir_admin(sesion, datos.credencial)
    kiosko = local_del_sistema(sesion, kiosko_id)
    kiosko.de_baja_en = None
    sesion.commit()
    return describir(sesion, kiosko)


@router.post("/solicitudes/listar")
def listar_solicitudes(datos: ConGoogle, sesion: SesionDep) -> list[SolicitudDelSistema]:
    exigir_admin(sesion, datos.credencial)
    filas = sesion.execute(
        select(SolicitudAlta, Usuario)
        .join(Usuario, Usuario.id == SolicitudAlta.usuario_id)
        .order_by(SolicitudAlta.creado_en)
    ).all()
    return [
        SolicitudDelSistema(
            id=solicitud.id,
            nombre=solicitud.nombre,
            direccion=solicitud.direccion,
            email=usuario.email,
            persona=usuario.nombre,
            creado_en=solicitud.creado_en,
        )
        for solicitud, usuario in filas
    ]


def solicitud_del_sistema(sesion: Session, solicitud_id: uuid.UUID) -> SolicitudAlta:
    solicitud = sesion.get(SolicitudAlta, solicitud_id)
    if solicitud is None:
        raise HTTPException(404, "Solicitud no encontrada")
    return solicitud


@router.post("/solicitudes/{solicitud_id}/aprobar")
def aprobar_solicitud(
    solicitud_id: uuid.UUID, datos: ConGoogle, sesion: SesionDep
) -> LocalDelSistema:
    exigir_admin(sesion, datos.credencial)
    solicitud = solicitud_del_sistema(sesion, solicitud_id)
    usuario = sesion.get(Usuario, solicitud.usuario_id)
    kiosko = abrir_local(sesion, usuario, solicitud.nombre, solicitud.direccion)
    sesion.commit()
    return describir(sesion, kiosko)


@router.post("/solicitudes/{solicitud_id}/descartar", status_code=204)
def descartar_solicitud(solicitud_id: uuid.UUID, datos: ConGoogle, sesion: SesionDep) -> None:
    exigir_admin(sesion, datos.credencial)
    sesion.delete(solicitud_del_sistema(sesion, solicitud_id))
    sesion.commit()
