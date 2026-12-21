import { describe, expect, it } from 'vitest'
import type { Producto } from './modelos'
import { leerLinea, nuevaLinea, totalRemito } from './remito'

const alfajor: Producto = {
  id: 'a',
  nombre: 'Alfajor',
  codigo_barras: null,
  precio_venta: 150000,
  costo: 100000,
  unidad: 'unidad',
  precio_libre: false,
  categoria: null,
  stock_minimo: 0,
  activo: true,
  nombres_en_listas: [],
  stock: 4,
}

describe('leerLinea', () => {
  it('sin tocar el costo no cambia ni el costo ni el precio', () => {
    expect(leerLinea(nuevaLinea(alfajor))).toMatchObject({ cantidad: 1, costo: 100000, precio: 150000, cambiaCosto: false, cambiaPrecio: false, valida: true })
  })

  it('con costo nuevo sugiere el precio con el mismo margen', () => {
    const leida = leerLinea({ ...nuevaLinea(alfajor), costo: '1200' })
    expect(leida).toMatchObject({ costo: 120000, precio: 180000, cambiaCosto: true, cambiaPrecio: true })
  })

  it('un precio tipeado gana al sugerido', () => {
    expect(leerLinea({ ...nuevaLinea(alfajor), costo: '1200', precio: '1700' }).precio).toBe(170000)
  })

  it('el costo vacío deja el que tenía; uno que no se entiende es inválido', () => {
    expect(leerLinea({ ...nuevaLinea(alfajor), costo: '' })).toMatchObject({ costo: 100000, valida: true })
    expect(leerLinea({ ...nuevaLinea(alfajor), costo: 'abc' }).valida).toBe(false)
  })

  it('la cantidad tiene que ser mayor a cero y entera si se vende por unidad', () => {
    expect(leerLinea({ ...nuevaLinea(alfajor), cantidad: '0' }).valida).toBe(false)
    expect(leerLinea({ ...nuevaLinea(alfajor), cantidad: '1,5' }).valida).toBe(false)
    expect(leerLinea({ ...nuevaLinea({ ...alfajor, unidad: 'kg' }), cantidad: '1,5' }).cantidad).toBe(1.5)
  })
})

describe('totalRemito', () => {
  it('suma cantidad por costo y saltea los que no tienen costo', () => {
    const lineas = [
      { ...nuevaLinea(alfajor), cantidad: '12' },
      { ...nuevaLinea({ ...alfajor, unidad: 'kg' }), cantidad: '0,25', costo: '9000' },
      nuevaLinea({ ...alfajor, costo: null }),
    ]
    expect(totalRemito(lineas)).toBe(12 * 100000 + 225000)
  })
})
