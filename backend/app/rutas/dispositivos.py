import uuid
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Header, HTTPException
from sqlalchemy import select

from app.esquemas import DispositivoGuardar, DispositivoLeer
from app.kiosko import KioskoIdDep, SesionDep, dispositivo_del_token, token_del_pedido
from app.modelos import Dispositivo

router = APIRouter(prefix="/api/dispositivos", tags=["dispositivos"])

Autorizacion = Annotated[str | None, Header()]


@router.get("")
def listar_dispositivos(
    sesion: SesionDep, kiosko_id: KioskoIdDep, authorization: Autorizacion = None
) -> list[DispositivoLeer]:
    """Los vinculados al kiosko, del último usado al más viejo. Los desvinculados no aparecen."""
    este = dispositivo_del_token(sesion, token_del_pedido(authorization))
    dispositivos = sesion.scalars(
        select(Dispositivo)
        .where(Dispositivo.kiosko_id == kiosko_id, Dispositivo.desvinculado_en.is_(None))
        .order_by(Dispositivo.usado_en.desc())
    )
    return [
        DispositivoLeer.model_validate(d).model_copy(
            update={"este": este is not None and d.id == este.id}
        )
        for d in dispositivos
    ]


@router.put("/este")
def guardar_este(
    datos: DispositivoGuardar,
    sesion: SesionDep,
    kiosko_id: KioskoIdDep,
    authorization: Autorizacion = None,
) -> DispositivoLeer:
    """Cambia el nombre o el uso del dispositivo que hace el pedido."""
    este = dispositivo_del_token(sesion, token_del_pedido(authorization))
    if este is None:
        raise HTTPException(404, "Este dispositivo no está vinculado con una cuenta")
    este.nombre = datos.nombre
    este.uso = datos.uso
    sesion.commit()
    return DispositivoLeer.model_validate(este).model_copy(update={"este": True})


@router.post("/{dispositivo_id}/desvincular")
def desvincular(
    dispositivo_id: uuid.UUID, sesion: SesionDep, kiosko_id: KioskoIdDep
) -> DispositivoLeer:
    dispositivo = sesion.get(Dispositivo, dispositivo_id)
    if dispositivo is None or dispositivo.kiosko_id != kiosko_id:
        raise HTTPException(404, "Dispositivo no encontrado")
    if dispositivo.desvinculado_en is None:
        dispositivo.desvinculado_en = datetime.now(UTC)
        sesion.commit()
    return dispositivo
