/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { aBase64, decodificarTexto, detectarFormato, ErrorArchivo, prepararArchivos } from './archivosLista'

const bytes = (...valores: number[]) => new Uint8Array(valores)
const lista = readFileSync(new URL('./fixtures/lista.xlsx', import.meta.url))

describe('detectarFormato', () => {
  it('reconoce cada formato por su firma', () => {
    expect(detectarFormato(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe('jpeg')
    expect(detectarFormato(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe('png')
    expect(detectarFormato(new TextEncoder().encode('RIFF\0\0\0\0WEBPVP8 '))).toBe('webp')
    expect(detectarFormato(new TextEncoder().encode('%PDF-1.7'))).toBe('pdf')
    expect(detectarFormato(new Uint8Array(lista))).toBe('xlsx')
    expect(detectarFormato(new TextEncoder().encode('codigo;precio\r\n1;2'))).toBe('texto')
  })

  it('no le cree al nombre: un PHP disfrazado de foto no pasa', () => {
    expect(detectarFormato(new TextEncoder().encode('<?php system($_GET["c"]); ?>'))).toBe('texto')
    expect(detectarFormato(bytes(0x7f, 0x45, 0x4c, 0x46, 0x02))).toBeNull()
  })

  it('rechaza el .xls viejo, que es binario', () => {
    expect(detectarFormato(bytes(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1))).toBeNull()
  })
})

describe('decodificarTexto', () => {
  it('lee UTF-8 y cae a Windows-1252', () => {
    expect(decodificarTexto(new TextEncoder().encode('Turrón'))).toBe('Turrón')
    expect(decodificarTexto(bytes(0x54, 0x75, 0x72, 0x72, 0xf3, 0x6e))).toBe('Turrón')
  })
})

describe('aBase64', () => {
  it('codifica igual que Node, también arrays largos', () => {
    const largo = new Uint8Array(100_000).map((_, i) => i % 256)
    expect(aBase64(largo)).toBe(Buffer.from(largo).toString('base64'))
  })
})

describe('prepararArchivos', () => {
  const archivo = (contenido: BlobPart, nombre: string) => new File([contenido], nombre)

  it('pasa el Excel a texto separado por tabs', async () => {
    const [parte] = await prepararArchivos([archivo(lista, 'lista.xlsx')])
    expect(parte).toMatchObject({ tipo: 'texto', nombre: 'lista.xlsx' })
    expect(parte.tipo === 'texto' && parte.texto.split('\n')[1]).toBe('7790580123457\tAlfajor simple de dulce de leche\t980.5\t24')
  })

  it('manda el PDF tal cual en base64', async () => {
    const [parte] = await prepararArchivos([archivo('%PDF-1.4 hola', 'lista.pdf')])
    expect(parte).toEqual({ nombre: 'lista.pdf', tipo: 'archivo', mimeType: 'application/pdf', base64: btoa('%PDF-1.4 hola') })
  })

  it('dice qué archivo falló y por qué', async () => {
    const binario = archivo(new Uint8Array([0x7f, 0x45, 0x4c, 0x46]), 'foto.jpg')
    await expect(prepararArchivos([binario])).rejects.toThrow('foto.jpg: tiene que ser una foto')
  })

  it('topea la cantidad y el tamaño', async () => {
    const muchos = Array.from({ length: 11 }, (_, i) => archivo('a;b', `${i}.csv`))
    await expect(prepararArchivos(muchos)).rejects.toBeInstanceOf(ErrorArchivo)
    await expect(prepararArchivos([archivo('%PDF-' + 'x'.repeat(11 * 1024 * 1024), 'grande.pdf')])).rejects.toThrow('más de 10 MB')
    await expect(prepararArchivos([archivo('a;b\n'.repeat(100_000), 'larga.csv')])).rejects.toThrow('subila en partes')
  })
})
