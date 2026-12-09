import { describe, expect, it } from 'vitest'
import { filtrarProductos } from './busqueda'

const PRODUCTOS = [
  { nombre: 'Gaseosa cola 500 ml', codigo_barras: '7790000000010', categoria: 'bebidas' as const },
  { nombre: 'Alfajor triple de chocolate', codigo_barras: '7790000000065', categoria: 'golosinas' as const },
  { nombre: 'Turrón de maní', codigo_barras: '7790000000126', categoria: 'golosinas' as const },
  { nombre: 'Fiambre', codigo_barras: null, categoria: 'fiambreria' as const },
]
const nombres = (lista: { nombre: string }[]) => lista.map((p) => p.nombre)

describe('filtrarProductos', () => {
  it('sin búsqueda muestra la categoría elegida, en orden alfabético', () => {
    expect(nombres(filtrarProductos(PRODUCTOS, '', 'golosinas'))).toEqual(['Alfajor triple de chocolate', 'Turrón de maní'])
    expect(filtrarProductos(PRODUCTOS, '  ', null)).toHaveLength(4)
  })

  it('buscando no la limita la categoría elegida', () => {
    expect(nombres(filtrarProductos(PRODUCTOS, 'gase', 'golosinas'))).toEqual(['Gaseosa cola 500 ml'])
  })

  it('ignora tildes y mayúsculas', () => {
    expect(nombres(filtrarProductos(PRODUCTOS, 'TURRON', null))).toEqual(['Turrón de maní'])
  })

  it('con números busca también en el código, y no confunde números del nombre', () => {
    expect(nombres(filtrarProductos(PRODUCTOS, '0065', null))).toEqual(['Alfajor triple de chocolate'])
    expect(nombres(filtrarProductos(PRODUCTOS, '500', null))).toEqual(['Gaseosa cola 500 ml'])
  })
})
