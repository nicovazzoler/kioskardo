from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.esquemas import ResumenCaja
from app.modelos import (
    Caja,
    MedioPago,
    MovimientoCaja,
    TipoMovimientoCaja,
    Venta,
    VentaDescuento,
    VentaPago,
)


def calcular_resumen(sesion: Session, caja: Caja) -> ResumenCaja:
    """Las ventas anuladas no cuentan. frontend/src/lib/resumenCaja.ts hace la misma cuenta
    para funcionar sin conexión: si cambia una, hay que cambiar la otra.
    """
    cantidad, total = sesion.execute(
        select(func.count(), func.coalesce(func.sum(Venta.total), 0)).where(
            Venta.caja_id == caja.id, Venta.anulada.is_(False)
        )
    ).one()

    descuentos = sesion.scalar(
        select(func.coalesce(func.sum(VentaDescuento.monto), 0))
        .join(Venta)
        .where(Venta.caja_id == caja.id, Venta.anulada.is_(False))
    )

    por_medio = {medio: 0 for medio in MedioPago}
    filas = sesion.execute(
        select(VentaPago.medio, func.sum(VentaPago.monto))
        .join(Venta)
        .where(Venta.caja_id == caja.id, Venta.anulada.is_(False))
        .group_by(VentaPago.medio)
    )
    for medio, monto in filas:
        por_medio[medio] = monto

    movimientos = {tipo: 0 for tipo in TipoMovimientoCaja}
    filas = sesion.execute(
        select(MovimientoCaja.tipo, func.sum(MovimientoCaja.monto))
        .where(MovimientoCaja.caja_id == caja.id)
        .group_by(MovimientoCaja.tipo)
    )
    for tipo, monto in filas:
        movimientos[tipo] = monto

    ingresos = movimientos[TipoMovimientoCaja.INGRESO]
    egresos = movimientos[TipoMovimientoCaja.EGRESO]
    return ResumenCaja(
        cantidad_ventas=cantidad,
        total_ventas=total,
        descuentos=descuentos,
        por_medio=por_medio,
        ingresos=ingresos,
        egresos=egresos,
        efectivo_esperado=caja.monto_inicial + por_medio[MedioPago.EFECTIVO] + ingresos - egresos,
    )
