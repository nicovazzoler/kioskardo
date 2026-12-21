/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ErrorExcel, leerExcel } from './excel'

const lista = new Uint8Array(readFileSync(new URL('./fixtures/lista.xlsx', import.meta.url)))

describe('leerExcel', () => {
  it('lee la primera hoja con textos compartidos, números y entidades', async () => {
    const filas = await leerExcel(lista)
    expect(filas[0]).toEqual(['Código', 'Descripción', 'Precio unitario', 'Unidades x caja'])
    expect(filas[1]).toEqual(['7790580123457', 'Alfajor simple de dulce de leche', '980.5', '24'])
    expect(filas[2]).toEqual(['AL-123', 'Turrón & maní <grande>', '450'])
    expect(filas[3]).toEqual(['', 'Caramelos ñandú', '12000', '1'])
    expect(filas.flat()).not.toContain('no se lee')
  })

  it('respeta las columnas salteadas', async () => {
    const filas = await leerExcel(lista)
    expect(filas.at(-1)).toEqual(['', '', '', '', '', 'nota al costado'])
  })

  it('rechaza lo que no es un zip', async () => {
    await expect(leerExcel(new TextEncoder().encode('Código;Precio\n1;2'))).rejects.toBeInstanceOf(ErrorExcel)
  })

  it('rechaza un zip que no es Excel', async () => {
    // Zip vacío: solo el registro de fin.
    const vacio = new Uint8Array(22)
    new DataView(vacio.buffer).setUint32(0, 0x06054b50, true)
    await expect(leerExcel(vacio)).rejects.toThrow('no es un Excel')
  })
})

describe('zip bomb', () => {
  it('corta la descompresión al pasar el tope', async () => {
    const bomba = new Uint8Array(readFileSync(new URL('./fixtures/bomba.xlsx', import.meta.url)))
    await expect(leerExcel(bomba)).rejects.toThrow('demasiado grande')
  })
})
