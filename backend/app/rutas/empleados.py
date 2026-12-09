import uuid

from fastapi import APIRouter, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.esquemas import EmpleadoGuardar, EmpleadoLeer
from app.kiosko import KioskoIdDep, SesionDep
from app.modelos import Empleado

router = APIRouter(prefix="/api/empleados", tags=["empleados"])


def exigir_empleado(sesion: Session, kiosko_id: uuid.UUID, empleado_id: uuid.UUID | None) -> None:
    """Para las referencias a quién atendía: None vale, uno de otro kiosko no."""
    if empleado_id is None:
        return
    empleado = sesion.get(Empleado, empleado_id)
    if empleado is None or empleado.kiosko_id != kiosko_id:
        raise HTTPException(422, "El empleado no existe")


@router.get("")
def listar_empleados(sesion: SesionDep, kiosko_id: KioskoIdDep) -> list[EmpleadoLeer]:
    """Incluye los dados de baja: hacen falta para mostrar sus horas en el historial."""
    return list(
        sesion.scalars(
            select(Empleado).where(Empleado.kiosko_id == kiosko_id).order_by(Empleado.nombre)
        )
    )


@router.put("/{empleado_id}")
def guardar_empleado(
    empleado_id: uuid.UUID, datos: EmpleadoGuardar, sesion: SesionDep, kiosko_id: KioskoIdDep
) -> EmpleadoLeer:
    empleado = sesion.get(Empleado, empleado_id)
    if empleado is None:
        empleado = Empleado(id=empleado_id, kiosko_id=kiosko_id)
        sesion.add(empleado)
    elif empleado.kiosko_id != kiosko_id:
        raise HTTPException(404, "Empleado no encontrado")
    empleado.nombre = datos.nombre
    empleado.activo = datos.activo
    if "pin_hash" in datos.model_fields_set:
        empleado.pin_hash = datos.pin_hash
    sesion.commit()
    return empleado
