import { afterEach, describe, expect, it, vi } from 'vitest'
import { elegirModelos, ErrorGemini, leerLista, validarFilas } from './gemini'

const generar = ['generateContent', 'countTokens']
const modelo = (nombre: string, metodos = generar) => ({ name: `models/${nombre}`, supportedGenerationMethods: metodos })

describe('elegirModelos', () => {
  it('pone primero el Flash estable más nuevo, después el lite y al final las pruebas', () => {
    const modelos = [
      modelo('gemini-2.0-flash-lite'),
      modelo('gemini-3-flash-preview'),
      modelo('gemini-2.5-flash'),
      modelo('gemini-2.5-pro'),
      modelo('gemini-2.5-flash-image'),
      modelo('gemini-2.5-flash-lite'),
      modelo('gemini-2.0-flash'),
      modelo('text-embedding-004', ['embedContent']),
      modelo('gemini-flash-latest'),
    ]
    expect(elegirModelos(modelos)).toEqual([
      'gemini-2.5-flash',
      'gemini-2.0-flash',
      'gemini-flash-latest',
      'gemini-2.5-flash-lite',
      'gemini-2.0-flash-lite',
      'gemini-3-flash-preview',
    ])
  })
})

describe('validarFilas', () => {
  it('deja pasar filas bien formadas y limpia los textos', () => {
    expect(validarFilas({ filas: [{ descripcion: ' Alfajor\u0007 ', codigo: '7790580123457', precio: 980.5, unidades: 24 }] })).toEqual([
      { descripcion: 'Alfajor', codigo: '7790580123457', precio: 980.5, unidades: 24 },
    ])
  })

  it('descarta precios raros y normaliza lo opcional', () => {
    const filas = validarFilas({
      filas: [
        { descripcion: 'Sin precio', codigo: null, precio: null, unidades: null },
        { descripcion: 'Negativo', codigo: null, precio: -5, unidades: null },
        { descripcion: 'Enorme', codigo: null, precio: 1e12, unidades: null },
        { descripcion: 'Precio en texto', codigo: null, precio: '100', unidades: null },
        { descripcion: '', codigo: null, precio: 100, unidades: null },
        'no es un objeto',
        { descripcion: 'Bien', codigo: 'x'.repeat(41), precio: 100, unidades: 2.5 },
      ],
    })
    expect(filas).toEqual([{ descripcion: 'Bien', codigo: null, precio: 100, unidades: null }])
  })

  it('rechaza lo que no tiene filas', () => {
    expect(() => validarFilas([{ descripcion: 'x' }])).toThrow(ErrorGemini)
    expect(() => validarFilas(null)).toThrow(ErrorGemini)
  })
})

describe('leerLista', () => {
  afterEach(() => vi.unstubAllGlobals())

  const json = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status })
  const respuestaCon = (filas: unknown[]) =>
    json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ filas }) }] } }] })

  it('si un modelo no tiene cupo prueba el siguiente', async () => {
    const pedidos: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        pedidos.push(url.replace(/^.*v1beta\//, ''))
        if (url.includes('/models?')) return json({ models: [modelo('gemini-2.5-flash'), modelo('gemini-2.5-flash-lite')] })
        if (url.includes('gemini-2.5-flash:')) return json({ error: {} }, 429)
        return respuestaCon([{ descripcion: 'Chicle', codigo: null, precio: 50, unidades: null }])
      }),
    )
    const filas = await leerLista('clave', [{ nombre: 'a.csv', tipo: 'texto', texto: 'Chicle;50' }])
    expect(filas).toEqual([{ descripcion: 'Chicle', codigo: null, precio: 50, unidades: null }])
    expect(pedidos).toEqual(['models?pageSize=1000', 'models/gemini-2.5-flash:generateContent', 'models/gemini-2.5-flash-lite:generateContent'])
  })

  it('avisa si la clave no sirve o la respuesta se cortó', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ error: {} }, 400)))
    await expect(leerLista('mala', [])).rejects.toThrow('no acepta la clave')

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url.includes('/models?')
          ? json({ models: [modelo('gemini-2.5-flash')] })
          : json({ candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: '{"filas":[' }] } }] }),
      ),
    )
    await expect(leerLista('clave', [])).rejects.toThrow('subila en partes')
  })
})
