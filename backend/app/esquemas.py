import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal, Self

from pydantic import BaseModel, ConfigDict, Field, computed_field, field_validator, model_validator

from app.config import config
from app.modelos import Categoria, MedioPago, Rol, TipoMovimientoCaja, TipoPromo, Unidad, Uso

Centavos = Annotated[int, Field(ge=0)]
Cantidad = Annotated[Decimal, Field(ge=0, max_digits=12, decimal_places=3)]


class SesionCrear(BaseModel):
    clave: str = Field(max_length=200)


class SesionLeer(BaseModel):
    token: str


class KioskoGuardar(BaseModel):
    nombre: str = Field(min_length=1, max_length=120)
    direccion: str | None = Field(default=None, max_length=200)
    telefono: str | None = Field(default=None, max_length=50)
    pie_ticket: str | None = Field(default=None, max_length=200)

    @field_validator("nombre")
    @classmethod
    def nombre_sin_espacios_sobrantes(cls, valor: str) -> str:
        valor = " ".join(valor.split())
        if not valor:
            raise ValueError("El nombre no puede estar vacío")
        return valor

    @field_validator("direccion", "telefono", "pie_ticket")
    @classmethod
    def vacio_es_none(cls, valor: str | None) -> str | None:
        valor = " ".join(valor.split()) if valor else None
        return valor or None


class KioskoLeer(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    nombre: str
    direccion: str | None
    telefono: str | None
    pie_ticket: str | None
    codigo_admin_hash: str | None

    # Sale de la config del servidor, no de la base.
    @computed_field
    @property
    def demo(self) -> bool:
        return config.modo_demo


class CodigoAdminGuardar(BaseModel):
    # None quita el código: Admin queda abierto.
    hash: str | None = Field(default=None, pattern=r"^[0-9a-f]{64}$")


class EmpleadoGuardar(BaseModel):
    nombre: str = Field(min_length=1, max_length=80)
    activo: bool = True
    # Sin el campo, el PIN queda como estaba: un pedido viejo de la cola no lo borra.
    pin_hash: str | None = Field(default=None, pattern=r"^[0-9a-f]{64}$")

    @field_validator("nombre")
    @classmethod
    def nombre_sin_espacios_sobrantes(cls, valor: str) -> str:
        valor = " ".join(valor.split())
        if not valor:
            raise ValueError("El nombre no puede estar vacío")
        return valor


class EmpleadoLeer(EmpleadoGuardar):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID


class PresenciaGuardar(BaseModel):
    empleado_id: uuid.UUID
    entrada: datetime
    salida: datetime | None = None

    @model_validator(mode="after")
    def salida_despues_de_entrada(self) -> Self:
        if self.salida is not None and self.salida < self.entrada:
            raise ValueError("La salida no puede ser antes de la entrada")
        return self


class PresenciaLeer(PresenciaGuardar):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    caja_id: uuid.UUID


class ProductoGuardar(BaseModel):
    codigo_barras: str | None = Field(default=None, max_length=64)
    nombre: str = Field(min_length=1, max_length=200)
    precio_venta: Centavos
    costo: Centavos | None = None
    unidad: Unidad = Unidad.UNIDAD
    precio_libre: bool = False
    categoria: Categoria | None = None
    stock_minimo: Cantidad = Decimal(0)
    activo: bool = True
    # None = no tocarlos: un cliente con la versión anterior no los manda y no tiene que borrarlos.
    nombres_en_listas: list[Annotated[str, Field(min_length=1, max_length=200)]] | None = Field(
        default=None, max_length=30
    )

    @field_validator("codigo_barras")
    @classmethod
    def vacio_es_none(cls, valor: str | None) -> str | None:
        valor = valor.strip() if valor else None
        return valor or None

    @field_validator("nombre")
    @classmethod
    def sin_espacios_sobrantes(cls, valor: str) -> str:
        valor = " ".join(valor.split())
        if not valor:
            raise ValueError("El nombre no puede estar vacío")
        return valor

    @model_validator(mode="after")
    def precio_libre_por_unidad(self) -> Self:
        if self.precio_libre and self.unidad == Unidad.KG:
            raise ValueError("Un producto de precio libre se vende por unidad, no por kg")
        return self


class ProductoLeer(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    codigo_barras: str | None
    nombre: str
    precio_venta: int
    costo: int | None
    unidad: Unidad
    precio_libre: bool
    categoria: Categoria | None
    # float y no Decimal: Pydantic serializa Decimal como string y el frontend espera números.
    stock_minimo: float
    activo: bool
    nombres_en_listas: list[str]
    stock: float


class MovimientoStockCrear(BaseModel):
    """`cantidad` en compra y merma: cuánto entra o sale. En ajuste: el stock real contado,
    y el movimiento se calcula por diferencia.
    """

    id: uuid.UUID
    motivo: Literal["compra", "merma", "ajuste"]
    cantidad: Cantidad


class PromoProductoDatos(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    producto_id: uuid.UUID
    cantidad: int = Field(default=1, ge=1, le=99)


# Qué campos de la regla pide cada tipo. Los demás se guardan en None.
CAMPOS_DE_TIPO: dict[TipoPromo, tuple[str, ...]] = {
    TipoPromo.DESTACADO: (),
    TipoPromo.LLEVA_PAGA: ("lleva", "paga"),
    TipoPromo.CANTIDAD_PRECIO: ("cantidad", "precio"),
    TipoPromo.PORCENTAJE: ("porcentaje",),
    TipoPromo.COMBO: ("precio",),
}


class PromoGuardar(BaseModel):
    nombre: str = Field(min_length=1, max_length=120)
    tipo: TipoPromo
    lleva: int | None = Field(default=None, ge=2, le=99)
    paga: int | None = Field(default=None, ge=1, le=98)
    cantidad: int | None = Field(default=None, ge=2, le=99)
    precio: int | None = Field(default=None, gt=0)
    porcentaje: int | None = Field(default=None, ge=1, le=99)
    hasta: date | None = None
    activa: bool = True
    todos_los_locales: bool = False
    productos: list[PromoProductoDatos] = Field(min_length=1, max_length=50)

    @field_validator("nombre")
    @classmethod
    def sin_espacios_sobrantes(cls, valor: str) -> str:
        valor = " ".join(valor.split())
        if not valor:
            raise ValueError("El nombre no puede estar vacío")
        return valor

    @model_validator(mode="after")
    def regla_completa(self) -> Self:
        pedidos = CAMPOS_DE_TIPO[self.tipo]
        for campo in ("lleva", "paga", "cantidad", "precio", "porcentaje"):
            if campo not in pedidos:
                setattr(self, campo, None)
            elif getattr(self, campo) is None:
                raise ValueError(f"Falta {campo} para una promo de tipo {self.tipo}")
        if self.tipo == TipoPromo.LLEVA_PAGA and self.paga >= self.lleva:
            raise ValueError("Tiene que pagar menos de los que lleva")
        if len({p.producto_id for p in self.productos}) != len(self.productos):
            raise ValueError("Un producto aparece dos veces")
        if self.tipo != TipoPromo.COMBO:
            for producto in self.productos:
                producto.cantidad = 1
        elif sum(p.cantidad for p in self.productos) < 2:
            raise ValueError("Un combo lleva al menos dos productos")
        return self


class PromoLeer(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    nombre: str
    tipo: TipoPromo
    lleva: int | None
    paga: int | None
    cantidad: int | None
    precio: int | None
    porcentaje: int | None
    hasta: date | None
    activa: bool
    todos_los_locales: bool
    productos: list[PromoProductoDatos]


class MovimientoStockLeer(BaseModel):
    id: uuid.UUID
    motivo: Literal["compra", "merma", "ajuste"]
    # Con signo: lo que entró (+) o salió (−). En un ajuste, la diferencia con lo que había.
    cantidad: float
    # El stock que quedó después de este movimiento, contando las ventas de antes.
    queda: float
    creado_en: datetime


class CajaAbrir(BaseModel):
    monto_inicial: Centavos
    # Viene del cliente: si se abrió sin conexión, la hora real es la del dispositivo.
    abierta_en: datetime | None = None
    abierta_por: uuid.UUID | None = None


class CajaLeer(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    abierta_en: datetime
    cerrada_en: datetime | None
    monto_inicial: int
    monto_contado: int | None
    nota: str | None
    abierta_por: uuid.UUID | None
    cerrada_por: uuid.UUID | None


class CajaCerrar(BaseModel):
    monto_contado: Centavos
    nota: str | None = Field(default=None, max_length=500)
    cerrada_en: datetime | None = None
    cerrada_por: uuid.UUID | None = None


class ResumenCaja(BaseModel):
    cantidad_ventas: int
    total_ventas: int
    # Lo que se descontó por promos. total_ventas ya lo tiene restado.
    descuentos: int
    por_medio: dict[MedioPago, int]
    ingresos: int
    egresos: int
    # Inicial + ventas en efectivo + ingresos - egresos: lo que debería haber en el cajón.
    efectivo_esperado: int


class CajaConResumen(CajaLeer):
    resumen: ResumenCaja
    presencias: list[PresenciaLeer]


class MovimientoCajaCrear(BaseModel):
    id: uuid.UUID
    tipo: TipoMovimientoCaja
    monto: Annotated[int, Field(gt=0)]
    motivo: str = Field(min_length=1, max_length=200)
    creado_en: datetime


class MovimientoCajaLeer(MovimientoCajaCrear):
    model_config = ConfigDict(from_attributes=True)

    caja_id: uuid.UUID


class VentaItemCrear(BaseModel):
    id: uuid.UUID
    producto_id: uuid.UUID | None
    nombre: str = Field(min_length=1, max_length=200)
    precio_unitario: Centavos
    cantidad: Annotated[Decimal, Field(gt=0, max_digits=12, decimal_places=3)]
    subtotal: Centavos

    @model_validator(mode="after")
    def subtotal_coherente(self) -> Self:
        # La cantidad se redondea a gramos, así que "$500 de caramelos" puede no dar exacto:
        # se tolera la diferencia de medio gramo más un centavo de redondeo.
        exacto = self.precio_unitario * self.cantidad
        tolerancia = self.precio_unitario * Decimal("0.0005") + 1
        if abs(self.subtotal - exacto) > tolerancia:
            raise ValueError(f"El subtotal de '{self.nombre}' no coincide con precio × cantidad")
        return self


class VentaPagoCrear(BaseModel):
    id: uuid.UUID
    medio: MedioPago
    monto: Annotated[int, Field(gt=0)]
    recibido: Centavos | None = None

    @model_validator(mode="after")
    def recibido_solo_en_efectivo(self) -> Self:
        if self.recibido is not None:
            if self.medio != MedioPago.EFECTIVO:
                raise ValueError("Solo los pagos en efectivo llevan monto recibido")
            if self.recibido < self.monto:
                raise ValueError("El monto recibido no alcanza")
        return self


class VentaDescuentoCrear(BaseModel):
    id: uuid.UUID
    promo_id: uuid.UUID
    nombre: str = Field(min_length=1, max_length=120)
    monto: Annotated[int, Field(gt=0)]


class VentaCrear(BaseModel):
    caja_id: uuid.UUID
    creado_en: datetime
    empleado_id: uuid.UUID | None = None
    items: list[VentaItemCrear] = Field(min_length=1)
    pagos: list[VentaPagoCrear] = Field(min_length=1)
    descuentos: list[VentaDescuentoCrear] = Field(default=[], max_length=50)

    @property
    def total(self) -> int:
        return sum(item.subtotal for item in self.items) - sum(d.monto for d in self.descuentos)

    @model_validator(mode="after")
    def una_vez_cada_promo(self) -> Self:
        if len({d.promo_id for d in self.descuentos}) < len(self.descuentos):
            raise ValueError("Una promo se aplica una sola vez por venta")
        return self

    @model_validator(mode="after")
    def pagos_cubren_el_total(self) -> Self:
        pagado = sum(pago.monto for pago in self.pagos)
        if pagado != self.total:
            raise ValueError(f"Los pagos suman {pagado} y el total es {self.total}")
        return self


class VentaItemLeer(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    producto_id: uuid.UUID | None
    nombre: str
    precio_unitario: int
    cantidad: float
    subtotal: int


class VentaPagoLeer(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    medio: MedioPago
    monto: int
    recibido: int | None


class VentaDescuentoLeer(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    promo_id: uuid.UUID
    nombre: str
    monto: int


class VentaLeer(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    caja_id: uuid.UUID
    empleado_id: uuid.UUID | None
    total: int
    anulada: bool
    creado_en: datetime
    items: list[VentaItemLeer]
    pagos: list[VentaPagoLeer]
    descuentos: list[VentaDescuentoLeer]


def sin_espacios_sobrantes(valor: str) -> str:
    valor = " ".join(valor.split())
    if not valor:
        raise ValueError("No puede estar vacío")
    return valor


def email_en_minusculas(valor: str) -> str:
    return valor.strip().lower()


PATRON_EMAIL = r"^\s*[^@\s]+@[^@\s]+\s*$"


class ConGoogle(BaseModel):
    # El token que Google le da al navegador después de elegir la cuenta.
    credencial: str = Field(min_length=1, max_length=5000)


class UsuarioLeer(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    nombre: str
    email: str


class LocalLeer(BaseModel):
    id: uuid.UUID
    nombre: str
    direccion: str | None
    rol: Rol
    dispositivos: int


class SolicitudPropia(BaseModel):
    nombre: str
    direccion: str | None


class CuentaLeer(BaseModel):
    usuario: UsuarioLeer
    locales: list[LocalLeer]
    # Entra al panel del sistema.
    admin: bool
    # El local que pidió y el admin todavía no dio de alta.
    solicitud: SolicitudPropia | None = None


class LocalAbrir(ConGoogle):
    nombre: str = Field(min_length=1, max_length=120)
    direccion: str | None = Field(default=None, max_length=200)

    _nombre = field_validator("nombre")(sin_espacios_sobrantes)

    @field_validator("direccion")
    @classmethod
    def vacio_es_none(cls, valor: str | None) -> str | None:
        return " ".join(valor.split()) or None if valor else None


class LocalCrear(LocalAbrir):
    email_duenio: str = Field(min_length=3, max_length=320, pattern=PATRON_EMAIL)

    _email = field_validator("email_duenio")(email_en_minusculas)


class MiembroLeer(BaseModel):
    email: str
    # None mientras la invitación no se usó: todavía no se sabe el nombre.
    nombre: str | None
    rol: Rol
    pendiente: bool


class MiembroCambiar(ConGoogle):
    """La credencial es la del dueño que hace el cambio; el email, el del encargado."""

    email: str = Field(min_length=3, max_length=320, pattern=PATRON_EMAIL)

    _email = field_validator("email")(email_en_minusculas)


class SolicitudDelSistema(BaseModel):
    id: uuid.UUID
    nombre: str
    direccion: str | None
    email: str
    persona: str
    creado_en: datetime


class LocalDelSistema(BaseModel):
    id: uuid.UUID
    nombre: str
    direccion: str | None
    duenios: list[str]
    # Emails invitados que todavía no entraron.
    invitados: list[str]
    dispositivos: int
    usado_en: datetime | None
    creado_en: datetime
    de_baja_en: datetime | None


class DispositivoGuardar(BaseModel):
    nombre: str = Field(min_length=1, max_length=80)
    uso: Uso

    _nombre = field_validator("nombre")(sin_espacios_sobrantes)


class DispositivoVincular(ConGoogle, DispositivoGuardar):
    kiosko_id: uuid.UUID


class DispositivoLeer(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    nombre: str
    uso: Uso
    usado_en: datetime
    este: bool = False


class DispositivoVinculado(BaseModel):
    token: str
    dispositivo: DispositivoLeer


class Sincronizacion(BaseModel):
    """Lo que un dispositivo guarda local. Productos y ventas traen solo lo que cambió, salvo con
    `productos_completos` o `ventas_completas`; lo demás es poco y viene siempre entero.
    """

    hasta: datetime
    productos_completos: bool
    ventas_completas: bool
    kiosko: KioskoLeer
    productos: list[ProductoLeer]
    promos: list[PromoLeer]
    empleados: list[EmpleadoLeer]
    caja: CajaLeer | None
    ventas: list[VentaLeer]
    movimientos: list[MovimientoCajaLeer]
    presencias: list[PresenciaLeer]
