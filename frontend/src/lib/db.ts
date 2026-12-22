import { Dexie, type EntityTable } from 'dexie'
import type { Caja, Empleado, Kiosko, MovimientoCaja, Presencia, Producto, Promo, Venta } from './modelos'

// Una request a la API que todavía no llegó al servidor.
export interface Pendiente {
  seq?: number
  metodo: 'PUT' | 'POST'
  ruta: string
  cuerpo: unknown
  // Tabla local donde se guarda lo que responde el servidor.
  destino: 'productos' | 'cajas' | 'ventas' | 'movimientosCaja' | 'kiosko' | 'empleados' | 'presencias' | 'promos'
  creado_en: string
  // Si el servidor la rechazó (4xx), queda acá con el motivo en vez de reintentarse para siempre.
  error?: string
}

// Datos sueltos del dispositivo, como hasta cuándo sincronizó. Se borran con el resto al cambiar de local.
export interface Meta {
  clave: string
  valor: string
}

export const db = new Dexie('kioskardo') as Dexie & {
  productos: EntityTable<Producto, 'id'>
  pendientes: EntityTable<Pendiente, 'seq'>
  cajas: EntityTable<Caja, 'id'>
  ventas: EntityTable<Venta, 'id'>
  movimientosCaja: EntityTable<MovimientoCaja, 'id'>
  kiosko: EntityTable<Kiosko, 'id'>
  empleados: EntityTable<Empleado, 'id'>
  presencias: EntityTable<Presencia, 'id'>
  promos: EntityTable<Promo, 'id'>
  meta: EntityTable<Meta, 'clave'>
}

// Solo se declaran las columnas por las que se busca (índices), no todas.
// "++seq" = autoincremental: mantiene el orden en que se hicieron los cambios.
db.version(1).stores({
  productos: 'id, codigo_barras, nombre',
  pendientes: '++seq',
})
// Cada cambio de esquema es una versión nueva; Dexie migra solo la base que ya existe en el dispositivo.
db.version(2).stores({
  cajas: 'id',
  ventas: 'id, caja_id',
})
db.version(3).stores({
  movimientosCaja: 'id, caja_id',
})
db.version(4).stores({
  kiosko: 'id',
})
db.version(5).stores({
  empleados: 'id, nombre',
  presencias: 'id, caja_id',
})
db.version(6).stores({
  promos: 'id',
})
// Las ventas guardadas antes de las promos no tienen el campo: se completa para no chequearlo en cada lado.
db.version(7)
  .stores({})
  .upgrade((tx) =>
    tx
      .table('ventas')
      .toCollection()
      .modify((venta: Venta) => {
        venta.descuentos ??= []
      }),
  )
// Lo mismo con los productos guardados antes de recordar los nombres de las listas.
db.version(8)
  .stores({})
  .upgrade((tx) =>
    tx
      .table('productos')
      .toCollection()
      .modify((producto: Producto) => {
        producto.nombres_en_listas ??= []
      }),
  )
db.version(9).stores({
  meta: 'clave',
})
