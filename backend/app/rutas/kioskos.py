from fastapi import APIRouter, HTTPException

from app import demo
from app.config import config
from app.esquemas import CodigoAdminGuardar, KioskoGuardar, KioskoLeer
from app.kiosko import KioskoIdDep, SesionDep
from app.modelos import Kiosko

router = APIRouter(prefix="/api/kiosko", tags=["kiosko"])


@router.get("")
def leer_kiosko(sesion: SesionDep, kiosko_id: KioskoIdDep) -> KioskoLeer:
    return sesion.get(Kiosko, kiosko_id)


@router.put("")
def guardar_kiosko(datos: KioskoGuardar, sesion: SesionDep, kiosko_id: KioskoIdDep) -> KioskoLeer:
    kiosko = sesion.get(Kiosko, kiosko_id)
    for campo, valor in datos.model_dump().items():
        setattr(kiosko, campo, valor)
    sesion.commit()
    return kiosko


@router.put("/codigo-admin")
def guardar_codigo_admin(
    datos: CodigoAdminGuardar, sesion: SesionDep, kiosko_id: KioskoIdDep
) -> KioskoLeer:
    """Recibe el hash, no el código: el servidor nunca lo ve. Es un freno para empleados, no
    seguridad: el hash viaja a cada dispositivo para poder pedir el código sin conexión.
    """
    if config.modo_demo:
        raise HTTPException(403, f"En la demo el código es {demo.CODIGO_ADMIN} y no se cambia")
    kiosko = sesion.get(Kiosko, kiosko_id)
    kiosko.codigo_admin_hash = datos.hash
    sesion.commit()
    return kiosko


@router.post("/reiniciar-demo")
def reiniciar_demo(sesion: SesionDep, kiosko_id: KioskoIdDep) -> KioskoLeer:
    if not config.modo_demo:
        raise HTTPException(404)
    kiosko = sesion.get(Kiosko, kiosko_id)
    demo.reiniciar(sesion, kiosko)
    return kiosko
