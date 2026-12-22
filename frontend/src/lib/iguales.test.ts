import { describe, expect, it } from 'vitest'
import { iguales } from './iguales'

describe('iguales', () => {
  it('no le importa el orden de las claves', () => {
    expect(iguales({ id: '1', nombre: 'Alfajor', precio: 1850 }, { precio: 1850, id: '1', nombre: 'Alfajor' })).toBe(true)
  })

  it('compara adentro de listas y objetos', () => {
    const venta = { id: 'v', items: [{ nombre: 'Alfajor', cantidad: 2 }], pagos: [] }
    expect(iguales(venta, structuredClone(venta))).toBe(true)
    expect(iguales(venta, { ...venta, items: [{ nombre: 'Alfajor', cantidad: 3 }] })).toBe(false)
  })

  it('una clave de más o de menos es una diferencia', () => {
    expect(iguales({ id: '1' }, { id: '1', anulada: false })).toBe(false)
  })

  it('una lista no es igual a un objeto con las mismas claves', () => {
    expect(iguales(['a'], { 0: 'a' })).toBe(false)
  })

  it('lo que no está guardado todavía es distinto', () => {
    expect(iguales(undefined, { id: '1' })).toBe(false)
  })
})
