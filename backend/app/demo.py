"""Modo demo (MODO_DEMO): los datos de muestra vuelven al arrancar y todas las noches."""

import asyncio
import hashlib
import logging
from datetime import datetime, time, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import SesionLocal
from app.modelos import Empleado, Kiosko
from app.sembrador import ARGENTINA, obtener_kiosko, sembrar, vaciar_datos
from app.semilla import NOMBRE_KIOSKO

# frontend/src/lib/demo.ts lo muestra en pantalla: si cambia acá, cambiarlo allá.
# Es también el PIN de todos los empleados de la demo.
CODIGO_ADMIN = "1234"
HORA_REINICIO = time(5, 0)

log = logging.getLogger(__name__)


def hashear_codigo(kiosko_id: str, codigo: str) -> str:
    """La misma cuenta que hashearCodigo en frontend/src/lib/codigoAdmin.ts."""
    return hashlib.sha256(f"{kiosko_id}:{codigo}".encode()).hexdigest()


def reiniciar(sesion: Session, kiosko: Kiosko) -> None:
    vaciar_datos(sesion, kiosko.id)
    kiosko.nombre = NOMBRE_KIOSKO
    kiosko.direccion = "Av. Siempreviva 742"
    kiosko.telefono = None
    kiosko.pie_ticket = "¡Gracias por su compra!"
    kiosko.codigo_admin_hash = hashear_codigo(str(kiosko.id), CODIGO_ADMIN)
    sembrar(sesion, kiosko)
    for empleado in sesion.scalars(select(Empleado).where(Empleado.kiosko_id == kiosko.id)):
        empleado.pin_hash = hashear_codigo(str(empleado.id), CODIGO_ADMIN)
    sesion.commit()


def segundos_hasta_el_reinicio(ahora: datetime) -> float:
    proximo = datetime.combine(ahora.astimezone(ARGENTINA).date(), HORA_REINICIO, ARGENTINA)
    if proximo <= ahora:
        proximo += timedelta(days=1)
    return (proximo - ahora).total_seconds()


def _reiniciar_con_sesion_propia() -> None:
    with SesionLocal() as sesion:
        reiniciar(sesion, obtener_kiosko(sesion))


async def mantener_demo() -> None:
    # Si una vuelta falla, la demo queda como estaba y se reintenta en la próxima.
    while True:
        try:
            await asyncio.to_thread(_reiniciar_con_sesion_propia)
        except Exception:
            log.exception("No se pudo reiniciar la demo")
        await asyncio.sleep(segundos_hasta_el_reinicio(datetime.now(ARGENTINA)))
