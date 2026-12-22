"""Todo lo que un dispositivo guarda local, en un solo pedido. Desde la última vez viajan solo los
productos y ventas que cambiaron: con miles de productos, bajarlos enteros cada 15 s pesa.
"""

import uuid
from datetime import datetime, timedelta

from fastapi import APIRouter
from sqlalchemy import func, select

from app.esquemas import Sincronizacion
from app.kiosko import KioskoIdDep, SesionDep
from app.modelos import Kiosko, Venta
from app.rutas.cajas import caja_abierta, movimientos_de_caja, presencias_de
from app.rutas.empleados import listar_empleados
from app.rutas.productos import productos_de
from app.rutas.promos import listar_promos

router = APIRouter(prefix="/api/sincronizar", tags=["sincronizar"])

# Una transacción que empezó antes del pedido anterior y terminó después no se vio en él: cada
# pedido vuelve a mirar este margen hacia atrás. Lo repetido el dispositivo lo descarta.
MARGEN = timedelta(minutes=1)


@router.get("")
def sincronizar(
    sesion: SesionDep,
    kiosko_id: KioskoIdDep,
    desde: datetime | None = None,
    caja: uuid.UUID | None = None,
) -> Sincronizacion:
    """`desde` es el `hasta` de la vez anterior; `caja`, la que el dispositivo tiene abierta."""
    hasta = sesion.scalar(select(func.now()))
    kiosko = sesion.get(Kiosko, kiosko_id)
    cambiados_desde = desde - MARGEN if desde else None
    if cambiados_desde and kiosko.datos_vaciados_en and kiosko.datos_vaciados_en >= cambiados_desde:
        cambiados_desde = None
    abierta = caja_abierta(sesion, kiosko_id)
    ventas_completas = cambiados_desde is None or abierta is None or abierta.id != caja

    ventas, movimientos, presencias = [], [], []
    if abierta:
        consulta = select(Venta).where(Venta.caja_id == abierta.id)
        if not ventas_completas:
            consulta = consulta.where(Venta.actualizado_en >= cambiados_desde)
        ventas = list(sesion.scalars(consulta.order_by(Venta.creado_en.desc())))
        movimientos = movimientos_de_caja(abierta.id, sesion, kiosko_id)
        presencias = presencias_de(sesion, abierta)

    return Sincronizacion(
        hasta=hasta,
        productos_completos=cambiados_desde is None,
        ventas_completas=ventas_completas,
        kiosko=kiosko,
        productos=productos_de(sesion, kiosko_id, cambiados_desde),
        promos=listar_promos(sesion, kiosko_id),
        empleados=listar_empleados(sesion, kiosko_id),
        caja=abierta,
        ventas=ventas,
        movimientos=movimientos,
        presencias=presencias,
    )
