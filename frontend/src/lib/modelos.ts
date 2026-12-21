// Espejo de los modelos del backend (backend/app/modelos.py).
// Montos en centavos, fechas en ISO 8601, ids en UUID generados en el cliente.

export type Unidad = 'unidad' | 'kg'
export type Categoria = 'bebidas' | 'golosinas' | 'snacks' | 'cigarrillos' | 'almacen' | 'lacteos' | 'fiambreria' | 'otros'
export type MedioPago = 'efectivo' | 'debito' | 'credito' | 'transferencia' | 'qr'
export type TipoMovimientoCaja = 'ingreso' | 'egreso'

export interface KioskoGuardar {
  nombre: string
  direccion: string | null
  telefono: string | null
  pie_ticket: string | null
}

export interface Kiosko extends KioskoGuardar {
  id: string
  // SHA-256 del código de admin. null: todavía no hay código y Admin queda abierto.
  codigo_admin_hash: string | null
  // El servidor corre como demo pública (MODO_DEMO).
  demo: boolean
}

export interface Empleado {
  id: string
  nombre: string
  activo: boolean
  // SHA-256 de "{id}:{pin}". null: elegirlo para atender no pide nada.
  pin_hash: string | null
}

// Un empleado en un turno (una caja): si entra tarde o se va antes, tiene sus propios horarios.
export interface Presencia {
  id: string
  caja_id: string
  empleado_id: string
  entrada: string
  // null mientras sigue en el turno.
  salida: string | null
}

export interface ProductoGuardar {
  codigo_barras: string | null
  nombre: string
  precio_venta: number
  costo: number | null
  unidad: Unidad
  // El precio se tipea al vender (ej: fiambre, con el monto que marca la balanza).
  precio_libre: boolean
  categoria: Categoria | null
  stock_minimo: number
  activo: boolean
  // Cómo figura en las listas de los proveedores; el cruce de una lista nueva los busca tal cual.
  nombres_en_listas: string[]
}

export interface Producto extends ProductoGuardar {
  id: string
  // Suma de todos los movimientos de stock; lo calcula el backend.
  stock: number
}

export interface MovimientoStock {
  id: string
  motivo: 'compra' | 'merma' | 'ajuste'
  // Con signo; en un ajuste, la diferencia con lo que había.
  cantidad: number
  // El stock que quedó después de este movimiento.
  queda: number
  creado_en: string
}

export interface MovimientoStockCrear {
  id: string
  // compra y merma: cuánto entra o sale. ajuste: el stock real contado.
  motivo: 'compra' | 'merma' | 'ajuste'
  cantidad: number
}

export interface Caja {
  id: string
  abierta_en: string
  cerrada_en: string | null
  monto_inicial: number
  monto_contado: number | null
  nota: string | null
  // Quién atendía al abrir y al cerrar. null si no había empleados anotados.
  abierta_por: string | null
  cerrada_por: string | null
}

export interface ResumenCaja {
  cantidad_ventas: number
  total_ventas: number
  // Lo que se descontó por promos. total_ventas ya lo tiene restado.
  descuentos: number
  por_medio: Record<MedioPago, number>
  ingresos: number
  egresos: number
  // Inicial + ventas en efectivo + ingresos - egresos: lo que debería haber en el cajón.
  efectivo_esperado: number
}

export interface CajaConResumen extends Caja {
  resumen: ResumenCaja
  presencias: Presencia[]
}

export interface Venta {
  id: string
  caja_id: string
  // Quién atendía la caja. null si el turno no tenía empleados anotados.
  empleado_id: string | null
  total: number
  anulada: boolean
  creado_en: string
  items: VentaItem[]
  pagos: VentaPago[]
  // Lo que descontó cada promo. `total` ya lo tiene restado.
  descuentos: VentaDescuento[]
}

export interface VentaDescuento {
  id: string
  promo_id: string
  // Copiado al vender, como el nombre de los ítems.
  nombre: string
  monto: number
}

export interface VentaPago {
  id: string
  medio: MedioPago
  monto: number
  // Solo efectivo: con cuánto pagó el cliente.
  recibido: number | null
}

export interface VentaItem {
  id: string
  // null en los ítems "Varios" (monto libre, sin producto).
  producto_id: string | null
  // Nombre y precio copiados al momento de vender: si mañana cambia el precio, el ticket viejo no cambia.
  nombre: string
  precio_unitario: number
  cantidad: number
  subtotal: number
}

export interface MovimientoCaja {
  id: string
  caja_id: string
  tipo: TipoMovimientoCaja
  monto: number
  motivo: string
  creado_en: string
}

export type TipoPromo = 'destacado' | 'lleva_paga' | 'cantidad_precio' | 'porcentaje' | 'combo'

export interface PromoProducto {
  producto_id: string
  // Solo el combo pide más de uno de un producto.
  cantidad: number
}

// Los campos de la regla que no usa el tipo van en null.
export interface PromoGuardar {
  nombre: string
  tipo: TipoPromo
  lleva: number | null
  paga: number | null
  cantidad: number | null
  precio: number | null
  porcentaje: number | null
  // Último día que vale, "2026-12-31". null: no vence.
  hasta: string | null
  activa: boolean
  todos_los_locales: boolean
  productos: PromoProducto[]
}

export interface Promo extends PromoGuardar {
  id: string
}
