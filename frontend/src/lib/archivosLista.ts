import { ErrorExcel, leerExcel } from './excel'

export const MAX_ARCHIVOS = 10
const MB = 1024 * 1024
const TOPES: Record<Formato, number> = { jpeg: 20 * MB, png: 20 * MB, webp: 20 * MB, pdf: 10 * MB, xlsx: 5 * MB, texto: 5 * MB }
// Gemini rechaza pedidos de más de 20 MB y el texto se cobra en tokens: se deja margen para ambos.
const MAX_ENVIO = 18 * MB
const MAX_TEXTO = 300_000
const LADO_FOTO = 2000

export type Formato = 'jpeg' | 'png' | 'webp' | 'pdf' | 'xlsx' | 'texto'

export type ParteLista =
  | { nombre: string; tipo: 'archivo'; mimeType: 'image/jpeg' | 'application/pdf'; base64: string }
  | { nombre: string; tipo: 'texto'; texto: string }

export class ErrorArchivo extends Error {}

function empiezaCon(bytes: Uint8Array, firma: number[], desde = 0): boolean {
  return firma.every((byte, i) => bytes[desde + i] === byte)
}

// El formato sale de los primeros bytes, no del nombre ni del tipo que informa el navegador:
// los dos los elige quien arma el archivo.
export function detectarFormato(bytes: Uint8Array): Formato | null {
  if (empiezaCon(bytes, [0xff, 0xd8, 0xff])) return 'jpeg'
  if (empiezaCon(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png'
  if (empiezaCon(bytes, [0x52, 0x49, 0x46, 0x46]) && empiezaCon(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return 'webp'
  if (empiezaCon(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return 'pdf'
  if (empiezaCon(bytes, [0x50, 0x4b, 0x03, 0x04])) return 'xlsx'
  return decodificarTexto(bytes) === null ? null : 'texto'
}

// UTF-8 o, si no, Windows-1252 (el CSV que guarda Excel en castellano). Con bytes de control no es texto.
export function decodificarTexto(bytes: Uint8Array): string | null {
  if (bytes.some((b) => (b < 0x20 && b !== 0x09 && b !== 0x0a && b !== 0x0d) || b === 0x7f)) return null
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

export function aBase64(bytes: Uint8Array): string {
  let binario = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binario)
}

// Dibujar la foto en un canvas y exportarla de nuevo deja solo los píxeles: cualquier cosa
// escondida en el archivo original (metadatos, otro formato pegado atrás) se pierde.
async function recodificarFoto(archivo: Blob): Promise<Uint8Array> {
  const imagen = await createImageBitmap(archivo).catch(() => {
    throw new ErrorArchivo('no se pudo abrir la imagen')
  })
  const escala = Math.min(1, LADO_FOTO / Math.max(imagen.width, imagen.height))
  const lienzo = new OffscreenCanvas(Math.round(imagen.width * escala), Math.round(imagen.height * escala))
  const contexto = lienzo.getContext('2d')
  if (!contexto) throw new ErrorArchivo('el navegador no puede procesar imágenes')
  contexto.drawImage(imagen, 0, 0, lienzo.width, lienzo.height)
  imagen.close()
  const jpeg = await lienzo.convertToBlob({ type: 'image/jpeg', quality: 0.85 })
  return new Uint8Array(await jpeg.arrayBuffer())
}

function filasATexto(filas: string[][]): string {
  return filas
    .filter((fila) => fila.some((celda) => celda !== ''))
    .map((fila) => fila.join('\t'))
    .join('\n')
}

async function prepararUno(archivo: File): Promise<ParteLista> {
  const bytes = new Uint8Array(await archivo.arrayBuffer())
  const formato = detectarFormato(bytes)
  if (!formato) throw new ErrorArchivo('tiene que ser una foto, un PDF, un Excel (.xlsx) o un CSV')
  if (bytes.length > TOPES[formato]) throw new ErrorArchivo(`pesa más de ${TOPES[formato] / MB} MB`)

  const nombre = archivo.name
  if (formato === 'pdf') return { nombre, tipo: 'archivo', mimeType: 'application/pdf', base64: aBase64(bytes) }
  if (formato === 'texto') return { nombre, tipo: 'texto', texto: decodificarTexto(bytes) ?? '' }
  if (formato === 'xlsx') {
    try {
      return { nombre, tipo: 'texto', texto: filasATexto(await leerExcel(bytes)) }
    } catch (error) {
      if (error instanceof ErrorExcel) throw new ErrorArchivo(error.message.replace(/^El /, 'el '))
      throw error
    }
  }
  return { nombre, tipo: 'archivo', mimeType: 'image/jpeg', base64: aBase64(await recodificarFoto(archivo)) }
}

export async function prepararArchivos(archivos: File[]): Promise<ParteLista[]> {
  if (archivos.length === 0) throw new ErrorArchivo('Elegí al menos un archivo')
  if (archivos.length > MAX_ARCHIVOS) throw new ErrorArchivo(`Se pueden subir hasta ${MAX_ARCHIVOS} archivos por vez`)

  const partes: ParteLista[] = []
  for (const archivo of archivos) {
    try {
      partes.push(await prepararUno(archivo))
    } catch (error) {
      if (error instanceof ErrorArchivo) throw new ErrorArchivo(`${archivo.name}: ${error.message}`)
      throw error
    }
  }

  const texto = partes.reduce((total, p) => total + (p.tipo === 'texto' ? p.texto.length : 0), 0)
  const envio = partes.reduce((total, p) => total + (p.tipo === 'archivo' ? p.base64.length : p.texto.length), 0)
  if (texto > MAX_TEXTO || envio > MAX_ENVIO) throw new ErrorArchivo('La lista es demasiado grande para leerla de una vez: subila en partes')
  return partes
}
