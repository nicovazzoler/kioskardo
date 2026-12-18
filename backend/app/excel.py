"""El Excel con todos los datos de un local, para que el comercio se los pueda llevar."""

import io
import uuid
from collections import defaultdict
from collections.abc import Iterable
from datetime import datetime
from decimal import Decimal
from typing import NamedTuple
from zoneinfo import ZoneInfo

from openpyxl import Workbook
from openpyxl.cell import WriteOnlyCell
from openpyxl.styles import Font
from openpyxl.utils import get_column_letter
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.modelos import (
    Caja,
    Categoria,
    Empleado,
    MedioPago,
    MovimientoCaja,
    MovimientoStock,
    Presencia,
    Producto,
    Venta,
    VentaDescuento,
    VentaItem,
    VentaPago,
)
from app.resumen import calcular_resumen

ZONA = ZoneInfo("America/Argentina/Buenos_Aires")
PESOS = '"$" #,##0.00'
FECHA = "dd/mm/yyyy hh:mm"
CANTIDAD = "#,##0.###"

CATEGORIAS = {
    Categoria.BEBIDAS: "Bebidas",
    Categoria.GOLOSINAS: "Golosinas",
    Categoria.SNACKS: "Snacks",
    Categoria.CIGARRILLOS: "Cigarrillos",
    Categoria.ALMACEN: "Almacén",
    Categoria.LACTEOS: "Lácteos",
    Categoria.FIAMBRERIA: "Fiambrería",
    Categoria.OTROS: "Otros",
}
MEDIOS = {
    MedioPago.EFECTIVO: "Efectivo",
    MedioPago.DEBITO: "Débito",
    MedioPago.CREDITO: "Crédito",
    MedioPago.TRANSFERENCIA: "Transferencia",
    MedioPago.QR: "QR",
}


class Columna(NamedTuple):
    titulo: str
    ancho: int
    formato: str | None = None


def armar_excel(sesion: Session, kiosko_id: uuid.UUID) -> bytes:
    # write_only escribe fila por fila sin tener todo el libro en memoria.
    libro = Workbook(write_only=True)
    _hoja(libro, "Productos", *_productos(sesion, kiosko_id))
    _hoja(libro, "Ventas", *_ventas(sesion, kiosko_id))
    _hoja(libro, "Productos vendidos", *_items(sesion, kiosko_id))
    _hoja(libro, "Turnos", *_turnos(sesion, kiosko_id))
    _hoja(libro, "Horas", *_horas(sesion, kiosko_id))
    _hoja(libro, "Movimientos de caja", *_movimientos(sesion, kiosko_id))
    salida = io.BytesIO()
    libro.save(salida)
    return salida.getvalue()


def _hoja(libro: Workbook, nombre: str, columnas: list[Columna], filas: Iterable[list]) -> None:
    hoja = libro.create_sheet(nombre)
    hoja.freeze_panes = "A2"
    for numero, columna in enumerate(columnas, start=1):
        hoja.column_dimensions[get_column_letter(numero)].width = columna.ancho

    def celda(valor, formato: str | None = None, negrita: bool = False) -> WriteOnlyCell:
        resultado = WriteOnlyCell(hoja, value=valor)
        if formato:
            resultado.number_format = formato
        if negrita:
            resultado.font = Font(bold=True)
        return resultado

    hoja.append([celda(c.titulo, negrita=True) for c in columnas])
    for fila in filas:
        hoja.append([celda(v, c.formato) for v, c in zip(fila, columnas, strict=True)])


def _pesos(centavos: int | None) -> Decimal | None:
    return None if centavos is None else Decimal(centavos) / 100


# Excel no guarda zona horaria: se escribe la hora de Argentina, que es la que vio el local.
def _local(fecha: datetime | None) -> datetime | None:
    return None if fecha is None else fecha.astimezone(ZONA).replace(tzinfo=None)


def _numero(venta_id: uuid.UUID) -> str:
    """El mismo número que el ticket (frontend/src/lib/ticket.ts)."""
    return str(venta_id)[:8].upper()


def _si(valor: bool) -> str:
    return "Sí" if valor else ""


def _nombres(sesion: Session, kiosko_id: uuid.UUID) -> dict[uuid.UUID | None, str]:
    """Nombre de cada empleado por id; None (nadie atendía) queda vacío."""
    filas = sesion.execute(
        select(Empleado.id, Empleado.nombre).where(Empleado.kiosko_id == kiosko_id)
    )
    return {None: "", **{empleado_id: nombre for empleado_id, nombre in filas}}


def _productos(sesion: Session, kiosko_id: uuid.UUID):
    columnas = [
        Columna("Código", 16),
        Columna("Nombre", 36),
        Columna("Categoría", 14),
        Columna("Unidad", 9),
        Columna("Precio", 12, PESOS),
        Columna("Costo", 12, PESOS),
        Columna("Stock", 10, CANTIDAD),
        Columna("Stock mínimo", 13, CANTIDAD),
        Columna("Activo", 8),
    ]
    sumas = sesion.execute(
        select(MovimientoStock.producto_id, func.sum(MovimientoStock.cantidad))
        .where(MovimientoStock.kiosko_id == kiosko_id)
        .group_by(MovimientoStock.producto_id)
    )
    stock = {producto_id: cantidad for producto_id, cantidad in sumas}
    productos = sesion.scalars(
        select(Producto).where(Producto.kiosko_id == kiosko_id).order_by(Producto.nombre)
    )
    filas = (
        [
            p.codigo_barras,
            p.nombre,
            CATEGORIAS.get(p.categoria, ""),
            "kg" if p.unidad == "kg" else "unidad",
            _pesos(p.precio_venta),
            _pesos(p.costo),
            stock.get(p.id, Decimal(0)),
            p.stock_minimo,
            _si(p.activo),
        ]
        for p in productos
    )
    return columnas, filas


def _ventas(sesion: Session, kiosko_id: uuid.UUID):
    columnas = [
        Columna("Fecha", 17, FECHA),
        Columna("N°", 11),
        Columna("Atendió", 16),
        Columna("Descuento promos", 16, PESOS),
        Columna("Total", 12, PESOS),
        *[Columna(nombre, 13, PESOS) for nombre in MEDIOS.values()],
        Columna("Anulada", 9),
    ]
    nombres = _nombres(sesion, kiosko_id)
    pagos: dict[uuid.UUID, dict[MedioPago, int]] = defaultdict(dict)
    filas_pagos = sesion.execute(
        select(VentaPago.venta_id, VentaPago.medio, func.sum(VentaPago.monto))
        .join(Venta)
        .where(Venta.kiosko_id == kiosko_id)
        .group_by(VentaPago.venta_id, VentaPago.medio)
    )
    for venta_id, medio, monto in filas_pagos:
        pagos[venta_id][medio] = monto
    descuentos = dict(
        sesion.execute(
            select(VentaDescuento.venta_id, func.sum(VentaDescuento.monto))
            .join(Venta)
            .where(Venta.kiosko_id == kiosko_id)
            .group_by(VentaDescuento.venta_id)
        ).all()
    )
    ventas = sesion.scalars(
        select(Venta).where(Venta.kiosko_id == kiosko_id).order_by(Venta.creado_en)
    )
    filas = (
        [
            _local(v.creado_en),
            _numero(v.id),
            nombres[v.empleado_id],
            _pesos(descuentos.get(v.id)),
            _pesos(v.total),
            *[_pesos(pagos[v.id].get(medio)) for medio in MEDIOS],
            _si(v.anulada),
        ]
        for v in ventas
    )
    return columnas, filas


def _items(sesion: Session, kiosko_id: uuid.UUID):
    columnas = [
        Columna("Fecha", 17, FECHA),
        Columna("N° venta", 11),
        Columna("Producto", 36),
        Columna("Cantidad", 10, CANTIDAD),
        Columna("Precio unitario", 15, PESOS),
        Columna("Subtotal", 12, PESOS),
        Columna("Anulada", 9),
    ]
    filas_items = sesion.execute(
        select(VentaItem, Venta.creado_en, Venta.anulada)
        .join(Venta)
        .where(Venta.kiosko_id == kiosko_id)
        .order_by(Venta.creado_en, VentaItem.id)
    )
    filas = (
        [
            _local(creado_en),
            _numero(item.venta_id),
            item.nombre,
            item.cantidad,
            _pesos(item.precio_unitario),
            _pesos(item.subtotal),
            _si(anulada),
        ]
        for item, creado_en, anulada in filas_items
    )
    return columnas, filas


def _turnos(sesion: Session, kiosko_id: uuid.UUID):
    columnas = [
        Columna("Apertura", 17, FECHA),
        Columna("Cierre", 17, FECHA),
        Columna("Empleados", 28),
        Columna("Abrió", 16),
        Columna("Cerró", 16),
        Columna("Inicial", 12, PESOS),
        Columna("Ventas", 8),
        Columna("Total vendido", 14, PESOS),
        Columna("Descuento promos", 16, PESOS),
        *[Columna(nombre, 13, PESOS) for nombre in MEDIOS.values()],
        Columna("Ingresos", 12, PESOS),
        Columna("Egresos", 12, PESOS),
        Columna("Efectivo esperado", 17, PESOS),
        Columna("Contado", 12, PESOS),
        Columna("Diferencia", 12, PESOS),
        Columna("Nota", 30),
    ]
    empleados: dict[uuid.UUID, set[str]] = defaultdict(set)
    filas_empleados = sesion.execute(
        select(Presencia.caja_id, Empleado.nombre)
        .join(Empleado)
        .where(Presencia.kiosko_id == kiosko_id)
    )
    for caja_id, nombre in filas_empleados:
        empleados[caja_id].add(nombre)
    nombres = _nombres(sesion, kiosko_id)
    cajas = sesion.scalars(
        select(Caja).where(Caja.kiosko_id == kiosko_id).order_by(Caja.abierta_en)
    ).all()

    def fila(caja: Caja) -> list:
        resumen = calcular_resumen(sesion, caja)
        contado = caja.monto_contado
        diferencia = None if contado is None else contado - resumen.efectivo_esperado
        return [
            _local(caja.abierta_en),
            _local(caja.cerrada_en),
            ", ".join(sorted(empleados[caja.id])),
            nombres[caja.abierta_por],
            nombres[caja.cerrada_por],
            _pesos(caja.monto_inicial),
            resumen.cantidad_ventas,
            _pesos(resumen.total_ventas),
            _pesos(resumen.descuentos),
            *[_pesos(resumen.por_medio[medio]) for medio in MEDIOS],
            _pesos(resumen.ingresos),
            _pesos(resumen.egresos),
            _pesos(resumen.efectivo_esperado),
            _pesos(contado),
            _pesos(diferencia),
            caja.nota,
        ]

    return columnas, (fila(caja) for caja in cajas)


def _horas(sesion: Session, kiosko_id: uuid.UUID):
    columnas = [
        Columna("Empleado", 24),
        Columna("Entrada", 17, FECHA),
        Columna("Salida", 17, FECHA),
        Columna("Horas", 8, "0.00"),
    ]
    presencias = sesion.execute(
        select(Presencia, Empleado.nombre)
        .join(Empleado)
        .where(Presencia.kiosko_id == kiosko_id)
        .order_by(Presencia.entrada)
    )
    filas = (
        [
            nombre,
            _local(p.entrada),
            _local(p.salida),
            None if p.salida is None else round((p.salida - p.entrada).total_seconds() / 3600, 2),
        ]
        for p, nombre in presencias
    )
    return columnas, filas


def _movimientos(sesion: Session, kiosko_id: uuid.UUID):
    columnas = [
        Columna("Fecha", 17, FECHA),
        Columna("Tipo", 10),
        Columna("Monto", 12, PESOS),
        Columna("Motivo", 40),
    ]
    movimientos = sesion.scalars(
        select(MovimientoCaja)
        .where(MovimientoCaja.kiosko_id == kiosko_id)
        .order_by(MovimientoCaja.creado_en)
    )
    filas = (
        [_local(m.creado_en), m.tipo.capitalize(), _pesos(m.monto), m.motivo] for m in movimientos
    )
    return columnas, filas
