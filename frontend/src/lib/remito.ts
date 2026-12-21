import { parsearCantidad } from './cantidad'
import { precioConMismoMargen } from './cruceLista'
import { centavosATexto, parsearPesos } from './dinero'
import type { Producto } from './modelos'

// Lo que se tipea en cada renglón del remito. precio null: sigue al sugerido por el costo nuevo.
export interface LineaRemito {
  producto: Producto
  cantidad: string
  costo: string
  precio: string | null
}

export interface LineaLeida {
  cantidad: number | null
  costo: number | null
  precio: number | null
  cambiaCosto: boolean
  cambiaPrecio: boolean
  valida: boolean
}

export function nuevaLinea(producto: Producto): LineaRemito {
  return { producto, cantidad: '1', costo: centavosATexto(producto.costo), precio: null }
}

// El costo vacío deja el que tenía; si cambia, el precio sugerido mantiene el margen.
export function leerLinea({ producto, ...texto }: LineaRemito): LineaLeida {
  const cantidad = parsearCantidad(texto.cantidad, producto.unidad)
  const costo = texto.costo.trim() ? parsearPesos(texto.costo) : producto.costo
  const cambiaCosto = costo !== null && costo !== producto.costo
  const sugerido = cambiaCosto ? precioConMismoMargen(producto, costo) : producto.precio_venta
  const precio = texto.precio === null ? sugerido : parsearPesos(texto.precio)
  return {
    cantidad,
    costo,
    precio,
    cambiaCosto,
    cambiaPrecio: precio !== null && precio !== producto.precio_venta,
    valida: cantidad !== null && cantidad > 0 && (costo !== null || !texto.costo.trim()) && precio !== null && precio > 0,
  }
}

// Lo que se le paga al proveedor. Los renglones sin costo no suman.
export function totalRemito(lineas: LineaRemito[]): number {
  return lineas.reduce((suma, linea) => {
    const { cantidad, costo } = leerLinea(linea)
    return suma + Math.round((cantidad ?? 0) * (costo ?? 0))
  }, 0)
}
