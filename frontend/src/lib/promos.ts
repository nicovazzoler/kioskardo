import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { formatearPesosCorto } from './dinero'
import type { Promo, PromoGuardar, TipoPromo } from './modelos'
import { encolar } from './sincronizacion'

export const TIPOS_PROMO: { valor: TipoPromo; nombre: string; ejemplo: string }[] = [
  { valor: 'lleva_paga', nombre: 'Lleva y paga menos', ejemplo: '2x1, 3x2' },
  { valor: 'cantidad_precio', nombre: 'Cantidad por precio', ejemplo: '3 por $ 3.500' },
  { valor: 'porcentaje', nombre: 'Porcentaje', ejemplo: '20% menos' },
  { valor: 'combo', nombre: 'Combo', ejemplo: 'Café + medialuna' },
  { valor: 'destacado', nombre: 'Solo destacar', ejemplo: 'Se muestra, no descuenta' },
]

export function usePromos() {
  return useLiveQuery(() => db.promos.toArray(), [])
}

// Las copias de los otros locales las arma el servidor: acá se guarda solo la de este.
export async function guardarPromo(id: string, datos: PromoGuardar) {
  await db.promos.put({ ...datos, id })
  await encolar('PUT', `/promos/${id}`, datos, 'promos')
}

// `hoy` en formato "2026-12-09", como `hasta`: comparar los textos alcanza.
export function estaVigente(promo: Promo, hoy: string): boolean {
  return promo.activa && promo.productos.length > 0 && (promo.hasta === null || promo.hasta >= hoy)
}

export function describirRegla(promo: PromoGuardar): string {
  switch (promo.tipo) {
    case 'lleva_paga':
      return `Lleva ${promo.lleva}, paga ${promo.paga}`
    case 'cantidad_precio':
      return `${promo.cantidad} por ${formatearPesosCorto(promo.precio ?? 0)}`
    case 'porcentaje':
      return `${promo.porcentaje}% menos`
    case 'combo':
      return `Combo por ${formatearPesosCorto(promo.precio ?? 0)}`
    case 'destacado':
      return 'Destacado'
  }
}
