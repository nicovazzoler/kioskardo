"""Montos en centavos (150050 = $1.500,50). Ids UUID generados en el cliente, para crear
sin conexión. Todo cuelga de un kiosko_id: cada kiosko es un local, aislado de los demás.
"""

import enum
import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Numeric,
    String,
    false,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


class Unidad(enum.StrEnum):
    UNIDAD = "unidad"
    KG = "kg"


class Categoria(enum.StrEnum):
    BEBIDAS = "bebidas"
    GOLOSINAS = "golosinas"
    SNACKS = "snacks"
    CIGARRILLOS = "cigarrillos"
    ALMACEN = "almacen"
    LACTEOS = "lacteos"
    FIAMBRERIA = "fiambreria"
    OTROS = "otros"


class MotivoStock(enum.StrEnum):
    COMPRA = "compra"
    VENTA = "venta"
    AJUSTE = "ajuste"
    MERMA = "merma"
    # Devuelve al stock lo que salió en una venta anulada.
    ANULACION = "anulacion"


class MedioPago(enum.StrEnum):
    EFECTIVO = "efectivo"
    DEBITO = "debito"
    CREDITO = "credito"
    TRANSFERENCIA = "transferencia"
    QR = "qr"


class TipoMovimientoCaja(enum.StrEnum):
    INGRESO = "ingreso"
    EGRESO = "egreso"


class Rol(enum.StrEnum):
    DUENIO = "duenio"
    ENCARGADO = "encargado"


class TipoPromo(enum.StrEnum):
    # Solo se muestra: el precio lo pone el kiosquero.
    DESTACADO = "destacado"
    # Lleva 3, paga 2.
    LLEVA_PAGA = "lleva_paga"
    # 3 por $ X.
    CANTIDAD_PRECIO = "cantidad_precio"
    PORCENTAJE = "porcentaje"
    # Productos distintos juntos a un precio.
    COMBO = "combo"


class Uso(enum.StrEnum):
    CAJA = "caja"
    PANTALLA = "pantalla"
    ESCANER = "escaner"
    # El celu del dueño, para ver Admin desde cualquier lado.
    PERSONAL = "personal"


def columna_enum(tipo: type[enum.StrEnum]) -> Enum:
    # VARCHAR + CHECK en vez de ENUM nativo: sumar un valor después es una migración simple.
    return Enum(
        tipo,
        native_enum=False,
        create_constraint=True,
        length=20,
        values_callable=lambda miembros: [m.value for m in miembros],
    )


def columna_creado_en() -> Mapped[datetime]:
    return mapped_column(DateTime(timezone=True), server_default=func.now())


class Kiosko(Base):
    __tablename__ = "kioskos"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    nombre: Mapped[str] = mapped_column(String(120))
    direccion: Mapped[str | None] = mapped_column(String(200))
    telefono: Mapped[str | None] = mapped_column(String(50))
    pie_ticket: Mapped[str | None] = mapped_column(String(200))
    # SHA-256 del código de admin, calculado en el dispositivo. Sin código, Admin queda abierto.
    codigo_admin_hash: Mapped[str | None] = mapped_column(String(64))
    creado_en: Mapped[datetime] = columna_creado_en()
    # De baja no se borra: los datos quedan y se puede reactivar desde el panel del sistema.
    de_baja_en: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # Lo pone vaciar_datos: los dispositivos que sincronizaron antes tienen que bajar todo de nuevo.
    datos_vaciados_en: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Empleado(Base):
    """No tiene usuario: se lo marca al abrir el turno y atiende la caja con su PIN, si tiene."""

    __tablename__ = "empleados"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    kiosko_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("kioskos.id"))
    nombre: Mapped[str] = mapped_column(String(80))
    # Dar de baja no borra: sus horas tienen que seguir apareciendo en el historial.
    activo: Mapped[bool] = mapped_column(server_default=text("true"))
    # SHA-256 de "{id}:{pin}", como el código de admin. None: elegirlo para atender no pide nada.
    pin_hash: Mapped[str | None] = mapped_column(String(64))
    creado_en: Mapped[datetime] = columna_creado_en()


class Producto(Base):
    __tablename__ = "productos"
    __table_args__ = (
        # Un código no se repite dentro de un kiosko. Los productos sin código (sueltos) no cuentan.
        Index(
            "uq_productos_kiosko_codigo",
            "kiosko_id",
            "codigo_barras",
            unique=True,
            postgresql_where=text("codigo_barras IS NOT NULL"),
        ),
        CheckConstraint("precio_venta >= 0", name="precio_no_negativo"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    kiosko_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("kioskos.id"), index=True)
    codigo_barras: Mapped[str | None] = mapped_column(String(64))
    nombre: Mapped[str] = mapped_column(String(200))
    precio_venta: Mapped[int] = mapped_column(BigInteger)
    costo: Mapped[int | None] = mapped_column(BigInteger)
    unidad: Mapped[Unidad] = mapped_column(columna_enum(Unidad), default=Unidad.UNIDAD)
    # El precio se tipea al vender (ej: fiambre, con el monto que marca la balanza).
    precio_libre: Mapped[bool] = mapped_column(default=False, server_default=false())
    # None = sin categoría: el producto aparece igual en "Todos" y en la búsqueda.
    categoria: Mapped[Categoria | None] = mapped_column(columna_enum(Categoria))
    stock_minimo: Mapped[Decimal] = mapped_column(Numeric(12, 3), default=0)
    # Los productos no se borran (las ventas viejas los referencian): se desactivan.
    activo: Mapped[bool] = mapped_column(default=True)
    # Cómo figura en las listas de los proveedores: el cruce de una lista nueva los busca tal cual.
    nombres_en_listas: Mapped[list[str]] = mapped_column(
        ARRAY(String(200)), default=list, server_default="{}"
    )
    creado_en: Mapped[datetime] = columna_creado_en()
    actualizado_en: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class MovimientoStock(Base):
    """El stock de un producto es la suma de sus movimientos: +24 compra, -2 venta, etc."""

    __tablename__ = "movimientos_stock"
    __table_args__ = (Index("ix_movimientos_stock_kiosko_fecha", "kiosko_id", "creado_en"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    kiosko_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("kioskos.id"))
    producto_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("productos.id"), index=True)
    # Numeric y no entero: los productos por peso se mueven en fracciones de kg.
    cantidad: Mapped[Decimal] = mapped_column(Numeric(12, 3))
    motivo: Mapped[MotivoStock] = mapped_column(columna_enum(MotivoStock))
    venta_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("ventas.id"))
    # clock_timestamp y no now(): now() es la hora de inicio de la transacción, y dos
    # movimientos de la misma transacción empatarían al ordenarlos.
    creado_en: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.clock_timestamp()
    )


class Promo(Base):
    """Los campos de la regla (lleva, paga, cantidad, precio, porcentaje) se usan según el tipo;
    el resto queda en None.
    """

    __tablename__ = "promos"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True)
    kiosko_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("kioskos.id"), index=True)
    # Las copias de una promo cargada para todos los locales comparten el grupo.
    grupo_id: Mapped[uuid.UUID | None] = mapped_column(index=True)
    nombre: Mapped[str] = mapped_column(String(120))
    tipo: Mapped[TipoPromo] = mapped_column(columna_enum(TipoPromo))
    lleva: Mapped[int | None]
    paga: Mapped[int | None]
    cantidad: Mapped[int | None]
    precio: Mapped[int | None] = mapped_column(BigInteger)
    porcentaje: Mapped[int | None]
    # Último día que vale, incluido. None: no vence.
    hasta: Mapped[date | None] = mapped_column(Date)
    activa: Mapped[bool] = mapped_column(default=True)
    creado_en: Mapped[datetime] = columna_creado_en()

    productos: Mapped[list["PromoProducto"]] = relationship(
        cascade="all, delete-orphan", order_by="PromoProducto.orden"
    )


class PromoProducto(Base):
    __tablename__ = "promo_productos"

    promo_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("promos.id", ondelete="CASCADE"), primary_key=True
    )
    producto_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("productos.id"), primary_key=True)
    # Solo el combo pide más de uno de un producto.
    cantidad: Mapped[int] = mapped_column(default=1)
    # Para devolverlos en el orden en que se cargaron.
    orden: Mapped[int] = mapped_column(default=0)


class Caja(Base):
    """Una sesión de caja: desde que se abre con un monto inicial hasta el cierre con arqueo."""

    __tablename__ = "cajas"
    __table_args__ = (
        # Solo una caja abierta por kiosko a la vez; lo garantiza la base, no el código.
        Index(
            "uq_cajas_una_abierta_por_kiosko",
            "kiosko_id",
            unique=True,
            postgresql_where=text("cerrada_en IS NULL"),
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    kiosko_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("kioskos.id"))
    abierta_en: Mapped[datetime] = columna_creado_en()
    cerrada_en: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    monto_inicial: Mapped[int] = mapped_column(BigInteger)
    # Lo que se contó físicamente al cerrar. El esperado se calcula con ventas y movimientos.
    monto_contado: Mapped[int | None] = mapped_column(BigInteger)
    nota: Mapped[str | None] = mapped_column(String(500))
    # Quién atendía al abrir y al cerrar (el que hizo el arqueo). None si no había empleados.
    abierta_por: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("empleados.id"))
    cerrada_por: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("empleados.id"))


class Presencia(Base):
    """Un empleado en un turno (una caja), de la entrada a la salida: de acá salen las horas.
    Si entra tarde o se va antes, tiene sus propios horarios; si vuelve, es otra presencia.
    """

    __tablename__ = "presencias"
    __table_args__ = (CheckConstraint("salida >= entrada", name="salida_despues_de_entrada"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    kiosko_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("kioskos.id"))
    caja_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cajas.id"), index=True)
    empleado_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("empleados.id"), index=True)
    entrada: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    # None mientras sigue en el turno. Al cerrar la caja se completa con la hora de cierre.
    salida: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Venta(Base):
    __tablename__ = "ventas"
    __table_args__ = (Index("ix_ventas_kiosko_fecha", "kiosko_id", "creado_en"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    kiosko_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("kioskos.id"))
    caja_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cajas.id"), index=True)
    # Quién atendía la caja. None en las ventas de un turno sin empleados anotados.
    empleado_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("empleados.id"))
    total: Mapped[int] = mapped_column(BigInteger)
    anulada: Mapped[bool] = mapped_column(default=False)
    creado_en: Mapped[datetime] = columna_creado_en()
    # creado_en lo manda el dispositivo (la hora en que se vendió); este es el del servidor, para
    # que la sincronización traiga las ventas nuevas y las anuladas desde la última vez.
    actualizado_en: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    items: Mapped[list["VentaItem"]] = relationship(
        back_populates="venta", cascade="all, delete-orphan"
    )
    pagos: Mapped[list["VentaPago"]] = relationship(
        back_populates="venta", cascade="all, delete-orphan"
    )
    descuentos: Mapped[list["VentaDescuento"]] = relationship(
        back_populates="venta", cascade="all, delete-orphan"
    )


class VentaItem(Base):
    __tablename__ = "venta_items"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    venta_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("ventas.id", ondelete="CASCADE"), index=True
    )
    # None en los ítems "Varios": un monto libre que no sale del inventario.
    producto_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("productos.id"))
    # Copia del nombre y precio al vender: si el producto cambia después, la venta queda como fue.
    nombre: Mapped[str] = mapped_column(String(200))
    precio_unitario: Mapped[int] = mapped_column(BigInteger)
    cantidad: Mapped[Decimal] = mapped_column(Numeric(12, 3))
    subtotal: Mapped[int] = mapped_column(BigInteger)

    venta: Mapped[Venta] = relationship(back_populates="items")


class VentaPago(Base):
    """Una venta puede pagarse con más de un medio (ej: parte efectivo, parte transferencia)."""

    __tablename__ = "venta_pagos"
    __table_args__ = (CheckConstraint("monto > 0", name="monto_positivo"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    venta_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("ventas.id", ondelete="CASCADE"), index=True
    )
    medio: Mapped[MedioPago] = mapped_column(columna_enum(MedioPago))
    # Lo que se aplica a la venta. En efectivo puede diferir de lo que entregó el cliente.
    monto: Mapped[int] = mapped_column(BigInteger)
    # Solo efectivo: con cuánto pagó el cliente, para calcular e imprimir el vuelto.
    recibido: Mapped[int | None] = mapped_column(BigInteger)

    venta: Mapped[Venta] = relationship(back_populates="pagos")


class VentaDescuento(Base):
    """Lo que descontó una promo en la venta. El total de la venta ya lo tiene restado."""

    __tablename__ = "venta_descuentos"
    __table_args__ = (CheckConstraint("monto > 0", name="monto_positivo"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    venta_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("ventas.id", ondelete="CASCADE"), index=True
    )
    promo_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("promos.id"))
    # Copia del nombre al vender, como en los ítems: si la promo cambia, el ticket queda como fue.
    nombre: Mapped[str] = mapped_column(String(120))
    monto: Mapped[int] = mapped_column(BigInteger)

    venta: Mapped[Venta] = relationship(back_populates="descuentos")


class MovimientoCaja(Base):
    """Plata que entra o sale de la caja sin ser una venta: pago a proveedor, retiro, cambio."""

    __tablename__ = "movimientos_caja"
    __table_args__ = (CheckConstraint("monto > 0", name="monto_positivo"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    kiosko_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("kioskos.id"))
    caja_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cajas.id"), index=True)
    tipo: Mapped[TipoMovimientoCaja] = mapped_column(columna_enum(TipoMovimientoCaja))
    monto: Mapped[int] = mapped_column(BigInteger)
    motivo: Mapped[str] = mapped_column(String(200))
    creado_en: Mapped[datetime] = columna_creado_en()


class Usuario(Base):
    """Dueño o encargado: entra con su cuenta de Google. Los empleados no tienen usuario."""

    __tablename__ = "usuarios"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    # El id de la cuenta en Google: no cambia aunque cambie el email.
    google_sub: Mapped[str] = mapped_column(String(255), unique=True)
    email: Mapped[str] = mapped_column(String(320))
    nombre: Mapped[str] = mapped_column(String(120))
    creado_en: Mapped[datetime] = columna_creado_en()


class Miembro(Base):
    """Qué kioskos maneja cada usuario y con qué rol."""

    __tablename__ = "miembros"

    usuario_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("usuarios.id"), primary_key=True)
    kiosko_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("kioskos.id"), primary_key=True)
    rol: Mapped[Rol] = mapped_column(columna_enum(Rol))
    creado_en: Mapped[datetime] = columna_creado_en()


class Dispositivo(Base):
    """Una tablet o celu vinculado a un kiosko. Del token se guarda el hash: con una copia de la
    base no se puede entrar.
    """

    __tablename__ = "dispositivos"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    kiosko_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("kioskos.id"), index=True)
    # Quién lo vinculó.
    usuario_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("usuarios.id"))
    nombre: Mapped[str] = mapped_column(String(80))
    uso: Mapped[Uso] = mapped_column(columna_enum(Uso))
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    creado_en: Mapped[datetime] = columna_creado_en()
    usado_en: Mapped[datetime] = columna_creado_en()
    # Desvinculado igual puede subir lo que vendió sin conexión; para leer, pide entrar de nuevo.
    desvinculado_en: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Invitacion(Base):
    """Una cuenta de Google invitada a un local: cuando entra la primera vez, pasa a ser miembro."""

    __tablename__ = "invitaciones"

    email: Mapped[str] = mapped_column(String(320), primary_key=True)
    kiosko_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("kioskos.id"), primary_key=True)
    rol: Mapped[Rol] = mapped_column(columna_enum(Rol))
    creado_en: Mapped[datetime] = columna_creado_en()


class SolicitudAlta(Base):
    """Una cuenta que pidió abrir su local. El admin la da de alta o la descarta."""

    __tablename__ = "solicitudes_alta"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    # Una por cuenta: si pide de nuevo, se actualiza la que ya estaba.
    usuario_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("usuarios.id"), unique=True)
    nombre: Mapped[str] = mapped_column(String(120))
    direccion: Mapped[str | None] = mapped_column(String(200))
    creado_en: Mapped[datetime] = columna_creado_en()
