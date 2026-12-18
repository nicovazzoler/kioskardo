import type { Promo, PromoGuardar, VentaItem } from './modelos'

type Linea = Pick<VentaItem, 'producto_id' | 'precio_unitario' | 'cantidad' | 'subtotal'>

export interface Descuento {
  promo_id: string
  nombre: string
  monto: number
}

// Ningún kiosco vende diez mil unidades en una venta: el tope evita armar listas enormes.
const TOPE_UNIDADES = 10_000

// Cada unidad vendida es una pieza. Lo pesado (cantidad con decimales) es una sola pieza que solo
// entra en las promos de porcentaje: "lleva 2" o "3 por $X" cuentan unidades.
interface Pieza {
  producto_id: string
  precio: number
  contable: boolean
}

function armarPiezas(lineas: Linea[]): Pieza[] {
  return lineas.flatMap((linea): Pieza[] => {
    const productoId = linea.producto_id
    if (!productoId) return []
    if (!Number.isInteger(linea.cantidad)) return [{ producto_id: productoId, precio: linea.subtotal, contable: false }]
    return Array.from({ length: Math.min(linea.cantidad, TOPE_UNIDADES) }, () => ({ producto_id: productoId, precio: linea.precio_unitario, contable: true }))
  })
}

const sumar = (piezas: Pieza[]) => piezas.reduce((suma, p) => suma + p.precio, 0)

function deMayorAMenor(piezas: Pieza[]): Pieza[] {
  return piezas.toSorted((a, b) => b.precio - a.precio)
}

// Grupos completos de `tamano`, armados con las piezas más caras primero.
function agrupar(piezas: Pieza[], tamano: number): Pieza[][] {
  const grupos: Pieza[][] = []
  for (let i = 0; i + tamano <= piezas.length; i += tamano) grupos.push(piezas.slice(i, i + tamano))
  return grupos
}

// Lo que descuenta la promo sola sobre esas piezas, y cuáles usa.
// backend/app/descuentos.py hace la misma cuenta para validar la venta: si cambia una, cambiar la otra.
function evaluarPromo(promo: PromoGuardar, piezas: Pieza[]): { monto: number; usadas: Pieza[] } {
  const ids = new Set(promo.productos.map((p) => p.producto_id))
  const contables = deMayorAMenor(piezas.filter((p) => p.contable && ids.has(p.producto_id)))
  let monto = 0
  const usadas: Pieza[] = []
  const usar = (grupo: Pieza[], descuento: number) => {
    if (descuento <= 0) return
    monto += descuento
    usadas.push(...grupo)
  }

  switch (promo.tipo) {
    case 'lleva_paga':
      // En cada grupo se regalan las más baratas.
      for (const grupo of agrupar(contables, promo.lleva!)) usar(grupo, sumar(grupo.slice(promo.paga!)))
      break
    case 'cantidad_precio':
      for (const grupo of agrupar(contables, promo.cantidad!)) usar(grupo, sumar(grupo) - promo.precio!)
      break
    case 'porcentaje': {
      const alcanzadas = piezas.filter((p) => ids.has(p.producto_id))
      usar(alcanzadas, Math.floor((sumar(alcanzadas) * promo.porcentaje! + 50) / 100))
      break
    }
    case 'combo': {
      const porProducto = promo.productos.map((p) => ({ cantidad: p.cantidad, piezas: contables.filter((c) => c.producto_id === p.producto_id) }))
      const combos = Math.min(...porProducto.map((p) => Math.floor(p.piezas.length / p.cantidad)))
      for (let i = 0; i < combos; i++) {
        const grupo = porProducto.flatMap((p) => p.piezas.slice(i * p.cantidad, (i + 1) * p.cantidad))
        usar(grupo, sumar(grupo) - promo.precio!)
      }
      break
    }
  }
  return { monto, usadas }
}

// Una unidad entra en una sola promo: se aplica la que más descuenta, se sacan sus piezas
// y se repite con lo que queda. `promos` tienen que venir ya filtradas (vigentes, no quitadas).
export function aplicarPromos(lineas: Linea[], promos: Promo[]): Descuento[] {
  let disponibles = armarPiezas(lineas)
  let candidatas = promos.filter((p) => p.tipo !== 'destacado')
  const descuentos: Descuento[] = []
  for (;;) {
    let mejor: { promo: Promo; monto: number; usadas: Pieza[] } | null = null
    for (const promo of candidatas) {
      const resultado = evaluarPromo(promo, disponibles)
      if (resultado.monto > 0 && (!mejor || resultado.monto > mejor.monto)) mejor = { promo, ...resultado }
    }
    if (!mejor) return descuentos
    const { promo, monto, usadas } = mejor
    descuentos.push({ promo_id: promo.id, nombre: promo.nombre, monto })
    const usadasSet = new Set(usadas)
    disponibles = disponibles.filter((p) => !usadasSet.has(p))
    candidatas = candidatas.filter((p) => p !== promo)
  }
}
