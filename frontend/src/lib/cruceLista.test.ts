import { describe, expect, it } from 'vitest'
import { conNombreRecordado, costoUnitario, cruzar, palabras, proponer, similitud } from './cruceLista'
import type { FilaLeida } from './gemini'
import type { Producto } from './modelos'

function producto(id: string, nombre: string, datos: Partial<Producto> = {}): Producto {
  return {
    id,
    nombre,
    codigo_barras: null,
    precio_venta: 150000,
    costo: 100000,
    unidad: 'unidad',
    precio_libre: false,
    categoria: null,
    stock_minimo: 0,
    activo: true,
    nombres_en_listas: [],
    stock: 0,
    ...datos,
  }
}

const fila = (descripcion: string, precio: number, datos: Partial<FilaLeida> = {}): FilaLeida => ({
  descripcion,
  codigo: null,
  precio,
  unidades: null,
  ...datos,
})

describe('palabras y similitud', () => {
  it('ignora tildes, puntos y cómo se escribe la medida', () => {
    expect(palabras('Alfajor JORGITO 50 grs.')).toEqual(new Set(['alfajor', 'jorgito', '50g']))
    expect(palabras('Coca-Cola 2,25 Lts')).toEqual(new Set(['coca', 'cola', '2.25l']))
    expect(similitud(palabras('Turrón Arcor 25g'), palabras('TURRON ARCOR 25 GR'))).toBe(1)
    expect(similitud(palabras('Alfajor Jorgito'), palabras('Chicle Beldent'))).toBe(0)
  })
})

describe('cruzar', () => {
  const productos = [
    producto('a', 'Alfajor Jorgito negro', { codigo_barras: '7790040123456' }),
    producto('b', 'Turrón Arcor 25g'),
    producto('c', 'Fiambre', { precio_libre: true }),
    producto('d', 'Chicle viejo', { activo: false, codigo_barras: '7790000000001' }),
  ]

  it('primero por código, aunque el nombre no se parezca, y acepta el UPC sin el 0', () => {
    const { pares } = cruzar([fila('ALF JORG NEG X 6', 5000, { codigo: '07790040123456', unidades: 6 })], productos)
    expect(pares).toMatchObject([{ indice: 0, producto: { id: 'a' }, por: 'codigo' }])
  })

  it('después por nombre parecido; lo que no se parece queda sin producto', () => {
    const { pares, sinProducto } = cruzar([fila('Galletitas Oreo', 900), fila('TURRON ARCOR 25 GR', 300)], productos)
    expect(pares).toMatchObject([{ indice: 1, producto: { id: 'b' }, por: 'nombre' }])
    expect(sinProducto.map((f) => f.descripcion)).toEqual(['Galletitas Oreo'])
  })

  it('no toca productos de precio libre ni inactivos', () => {
    const { pares } = cruzar([fila('Fiambre', 100), fila('Chicle viejo', 10, { codigo: '7790000000001' })], productos)
    expect(pares).toEqual([])
  })

  it('un nombre ya confirmado cruza exacto, aunque otro producto se le parezca más', () => {
    const conRecordado = [
      ...productos,
      producto('e', 'Alfajor Jorgito blanco', { nombres_en_listas: ['ALF JORGITO BCO  x6'] }),
    ]
    const { pares } = cruzar([fila('alf jorgito bco x6', 5000)], conRecordado)
    expect(pares).toMatchObject([{ producto: { id: 'e' }, por: 'recordado' }])
  })

  it('cada producto se lo queda la fila que más se le parece', () => {
    const { pares, sinProducto } = cruzar([fila('Turrón Arcor 25g x 50', 300), fila('Turrón Arcor 25g', 10)], productos)
    expect(pares).toMatchObject([{ indice: 1, producto: { id: 'b' } }])
    expect(sinProducto).toHaveLength(1)
  })
})

describe('conNombreRecordado', () => {
  it('suma la descripción limpia y no repite la misma con otras mayúsculas o espacios', () => {
    const p = producto('a', 'Alfajor', { nombres_en_listas: ['ALF. JORGITO'] })
    expect(conNombreRecordado(p, '  Alf.   Nuevo ')).toEqual(['ALF. JORGITO', 'Alf. Nuevo'])
    expect(conNombreRecordado(p, 'alf.  jorgito')).toBe(p.nombres_en_listas)
  })

  it('guarda los últimos 30', () => {
    const p = producto('a', 'Alfajor', { nombres_en_listas: Array.from({ length: 30 }, (_, i) => `n${i}`) })
    const nombres = conNombreRecordado(p, 'nuevo')
    expect(nombres).toHaveLength(30)
    expect(nombres.at(0)).toBe('n1')
    expect(nombres.at(-1)).toBe('nuevo')
  })
})

describe('costo y precio sugerido', () => {
  it('divide el bulto y suma el IVA si se pide', () => {
    expect(costoUnitario(fila('x', 7200, { unidades: 24 }), false)).toBe(30000)
    expect(costoUnitario(fila('x', 7200, { unidades: 24 }), true)).toBe(36300)
  })

  it('mantiene el margen y redondea para arriba a $10', () => {
    // Costo $1000 → $1100 con venta a $1500: 1650 justo.
    const par = { indice: 0, fila: fila('x', 1100), producto: producto('a', 'x'), por: 'codigo' as const }
    expect(proponer(par, false)).toEqual({ costoNuevo: 110000, precioSugerido: 165000, cambia: true, rara: false })
    // $1123 → 1684,50 → 1690.
    expect(proponer({ ...par, fila: fila('x', 1123) }, false).precioSugerido).toBe(169000)
  })

  it('sin costo anterior deja el precio como está', () => {
    const par = { indice: 0, fila: fila('x', 800), producto: producto('a', 'x', { costo: null }), por: 'codigo' as const }
    expect(proponer(par, false)).toEqual({ costoNuevo: 80000, precioSugerido: 150000, cambia: true, rara: false })
  })

  it('marca como rara una suba o baja de más del doble', () => {
    const par = { indice: 0, fila: fila('x', 24000), producto: producto('a', 'x'), por: 'codigo' as const }
    expect(proponer(par, false).rara).toBe(true)
    expect(proponer({ ...par, fila: fila('x', 1000) }, false)).toMatchObject({ cambia: false, rara: false })
  })
})
