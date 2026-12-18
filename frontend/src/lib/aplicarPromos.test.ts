import { describe, expect, it } from 'vitest'
import { aplicarPromos } from './aplicarPromos'
import type { Promo } from './modelos'

function promo(id: string, cambios: Partial<Promo>): Promo {
  return {
    id,
    nombre: id,
    tipo: 'lleva_paga',
    lleva: null,
    paga: null,
    cantidad: null,
    precio: null,
    porcentaje: null,
    hasta: null,
    activa: true,
    todos_los_locales: false,
    productos: [],
    ...cambios,
  }
}

const de = (...ids: string[]) => ids.map((producto_id) => ({ producto_id, cantidad: 1 }))

function linea(producto_id: string | null, precio: number, cantidad = 1) {
  return { producto_id, precio_unitario: precio, cantidad, subtotal: Math.round(precio * cantidad) }
}

const dosPorUno = promo('2x1', { tipo: 'lleva_paga', lleva: 2, paga: 1, productos: de('alfajor', 'turron') })

describe('aplicarPromos', () => {
  it('lleva 2 paga 1: regala la más barata de cada par y las sueltas no entran', () => {
    const lineas = [linea('alfajor', 1000, 3), linea('turron', 600)]
    expect(aplicarPromos(lineas, [dosPorUno])).toEqual([{ promo_id: '2x1', nombre: '2x1', monto: 1600 }])
  })

  it('N por $X descuenta solo los grupos completos', () => {
    const tres = promo('3x', { tipo: 'cantidad_precio', cantidad: 3, precio: 6500, productos: de('cola', 'lima') })
    const lineas = [linea('cola', 2500, 4), linea('lima', 2400)]
    // Grupo de las tres más caras (2500 × 3 = 7500) → 1000 de descuento. Quedan dos sueltas.
    expect(aplicarPromos(lineas, [tres])).toEqual([{ promo_id: '3x', nombre: '3x', monto: 1000 }])
  })

  it('porcentaje redondea al centavo e incluye lo pesado', () => {
    const veinte = promo('20', { tipo: 'porcentaje', porcentaje: 20, productos: de('galletita', 'queso') })
    const lineas = [linea('galletita', 1234), linea('queso', 10000, 0.255)]
    // (1234 + 2550) × 20% = 756,8
    expect(aplicarPromos(lineas, [veinte])[0].monto).toBe(757)
  })

  it('combo arma tantos como alcancen y respeta la cantidad de cada producto', () => {
    const combo = promo('combo', { tipo: 'combo', precio: 2500, productos: [{ producto_id: 'medialuna', cantidad: 2 }, { producto_id: 'cafe', cantidad: 1 }] })
    const lineas = [linea('medialuna', 800, 5), linea('cafe', 1500, 3)]
    // Dos combos (4 medialunas + 2 cafés): cada uno vale 3100 y se cobra 2500.
    expect(aplicarPromos(lineas, [combo])[0].monto).toBe(1200)
  })

  it('un combo que sale más caro que suelto no se aplica', () => {
    const caro = promo('caro', { tipo: 'combo', precio: 5000, productos: de('cerveza', 'papas') })
    expect(aplicarPromos([linea('cerveza', 2000), linea('papas', 1500)], [caro])).toEqual([])
  })

  it('si dos promos tocan el mismo producto va la que más descuenta, sin sumarse', () => {
    const diez = promo('10', { tipo: 'porcentaje', porcentaje: 10, productos: de('alfajor') })
    const lineas = [linea('alfajor', 1000, 2)]
    expect(aplicarPromos(lineas, [diez, dosPorUno])).toEqual([{ promo_id: '2x1', nombre: '2x1', monto: 1000 }])
  })

  it('lo que sobra de una promo puede entrar en otra', () => {
    const diez = promo('10', { tipo: 'porcentaje', porcentaje: 10, productos: de('alfajor') })
    const lineas = [linea('alfajor', 1000, 3)]
    // Dos alfajores van al 2x1 y el tercero queda con el 10%.
    expect(aplicarPromos(lineas, [diez, dosPorUno]).map((d) => d.monto)).toEqual([1000, 100])
  })

  it('ignora destacados, ítems varios y productos de otras promos', () => {
    const destacado = promo('nuevo', { tipo: 'destacado', productos: de('energizante') })
    expect(aplicarPromos([linea(null, 5000), linea('energizante', 2000, 2)], [destacado, dosPorUno])).toEqual([])
  })
})
