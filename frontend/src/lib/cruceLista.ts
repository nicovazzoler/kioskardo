import type { FilaLeida } from './gemini'
import type { Producto } from './modelos'
import { normalizar } from './texto'

const SIMILITUD_MINIMA = 0.6
const IVA = 1.21
const MAXIMO_NOMBRES = 30

export interface Par {
  indice: number
  fila: FilaLeida
  producto: Producto
  // recordado: la fila se llama igual que en una lista ya confirmada. elegido: lo eligió la persona.
  por: 'codigo' | 'recordado' | 'nombre' | 'elegido'
}

export interface Propuesta {
  costoNuevo: number
  precioSugerido: number
  cambia: boolean
  // El costo se multiplicó o dividió por más de 2: suele ser que la caja se leyó como unidad.
  rara: boolean
}

const UNIDADES: Record<string, string> = { gr: 'g', grs: 'g', g: 'g', kg: 'kg', ml: 'ml', cc: 'ml', l: 'l', lt: 'l', lts: 'l' }

// "Alfajor JORGITO 50 grs." → {alfajor, jorgito, 50g}
export function palabras(texto: string): Set<string> {
  const limpio = normalizar(texto)
    .replace(/[^a-z0-9.,]+/g, ' ')
    .replace(/(\d)[.,](\d)/g, '$1.$2')
    .replace(/[,]|\.(?!\d)/g, ' ')
    .replace(/(\d+(?:\.\d+)?)\s*(grs|gr|g|kg|ml|cc|lts|lt|l)\b/g, (_, numero: string, unidad: string) => `${numero}${UNIDADES[unidad]}`)
  return new Set(limpio.split(/\s+/).filter((p) => p.length > 1 || /\d/.test(p)))
}

// Coeficiente de Dice: 1 si tienen las mismas palabras, 0 si no comparten ninguna.
export function similitud(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0
  let comunes = 0
  for (const palabra of a) if (b.has(palabra)) comunes++
  return (2 * comunes) / (a.size + b.size)
}

// "ALF.  Jorgito " y "alf. jorgito" son el mismo renglón de la lista.
const claveDeNombre = (texto: string) => normalizar(texto).replace(/\s+/g, ' ')

// Suma la descripción de la lista a los nombres del producto, si no la tenía. Los más viejos se van.
export function conNombreRecordado(producto: Producto, descripcion: string): string[] {
  const nombres = producto.nombres_en_listas
  const limpio = descripcion.trim().replace(/\s+/g, ' ').slice(0, 200)
  if (!limpio || nombres.some((n) => claveDeNombre(n) === claveDeNombre(limpio))) return nombres
  return [...nombres, limpio].slice(-MAXIMO_NOMBRES)
}

// Un mismo código puede venir como EAN-13 o como UPC-A, que es el mismo sin el 0 de adelante.
const sinCerosAdelante = (codigo: string) => codigo.trim().replace(/^0+/, '')

export function cruzar(filas: FilaLeida[], productos: Producto[]): { pares: Par[]; sinProducto: FilaLeida[] } {
  const candidatos = productos.filter((p) => p.activo && !p.precio_libre)
  const porCodigo = new Map(candidatos.filter((p) => p.codigo_barras).map((p) => [sinCerosAdelante(p.codigo_barras!), p]))
  const porNombreRecordado = new Map(candidatos.flatMap((p) => p.nombres_en_listas.map((n) => [claveDeNombre(n), p] as const)))
  const usados = new Set<string>()
  const pares: Par[] = []
  const pendientes: number[] = []

  filas.forEach((fila, indice) => {
    const porCodigoLeido = fila.codigo ? porCodigo.get(sinCerosAdelante(fila.codigo)) : undefined
    const recordado = porNombreRecordado.get(claveDeNombre(fila.descripcion))
    const [producto, por] = porCodigoLeido ? [porCodigoLeido, 'codigo' as const] : [recordado, 'recordado' as const]
    if (producto && !usados.has(producto.id)) {
      usados.add(producto.id)
      pares.push({ indice, fila, producto, por })
    } else pendientes.push(indice)
  })

  // Por nombre se asignan primero los pares más parecidos, para que un producto no se lo quede
  // una fila que se le parece menos.
  const palabrasProducto = candidatos.map((p) => [p, palabras(p.nombre)] as const)
  const opciones = pendientes.flatMap((indice) => {
    const deFila = palabras(filas[indice].descripcion)
    return palabrasProducto
      .map(([producto, deProducto]) => ({ indice, producto, valor: similitud(deFila, deProducto) }))
      .filter((o) => o.valor >= SIMILITUD_MINIMA)
  })
  const asignadas = new Set<number>()
  for (const { indice, producto } of opciones.toSorted((a, b) => b.valor - a.valor)) {
    if (asignadas.has(indice) || usados.has(producto.id)) continue
    asignadas.add(indice)
    usados.add(producto.id)
    pares.push({ indice, fila: filas[indice], producto, por: 'nombre' })
  }

  return {
    pares: pares.toSorted((a, b) => a.indice - b.indice),
    sinProducto: pendientes.filter((i) => !asignadas.has(i)).map((i) => filas[i]),
  }
}

// En centavos, por unidad: el precio de la lista dividido las unidades del bulto.
export function costoUnitario(fila: FilaLeida, conIva: boolean): number {
  return Math.round(((fila.precio * 100) / (fila.unidades ?? 1)) * (conIva ? IVA : 1))
}

// Mantiene el margen que tenía el producto y redondea para arriba a $10. Sin costo anterior, no lo toca.
export function precioConMismoMargen(producto: Producto, costoNuevo: number): number {
  const costoViejo = producto.costo
  return costoViejo && costoViejo > 0 ? Math.ceil((costoNuevo * producto.precio_venta) / costoViejo / 1000) * 1000 : producto.precio_venta
}

export function proponer(par: Par, conIva: boolean): Propuesta {
  const { producto } = par
  const costoNuevo = costoUnitario(par.fila, conIva)
  const costoViejo = producto.costo
  const proporcion = costoViejo && costoViejo > 0 ? costoNuevo / costoViejo : 1
  return {
    costoNuevo,
    precioSugerido: precioConMismoMargen(producto, costoNuevo),
    cambia: costoNuevo !== costoViejo,
    rara: proporcion > 2 || proporcion < 0.5,
  }
}
