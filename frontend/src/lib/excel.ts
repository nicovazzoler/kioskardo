// Un .xlsx es un zip con XML adentro. Se lee a mano para no sumar una dependencia que procese
// archivos de terceros: solo la primera hoja y solo los valores, que es lo que trae una lista de precios.

const MAX_DESCOMPRIMIDO = 30 * 1024 * 1024

interface Entrada {
  metodo: number
  comprimido: number
  descomprimido: number
  offsetLocal: number
}

export class ErrorExcel extends Error {}

function entradasDelZip(bytes: Uint8Array): Map<string, Entrada> {
  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  // El índice del zip está al final; antes puede haber un comentario de hasta 64 KB.
  let fin = -1
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 0xffff); i--) {
    if (vista.getUint32(i, true) === 0x06054b50) {
      fin = i
      break
    }
  }
  if (fin < 0) throw new ErrorExcel('El archivo no es un Excel válido')

  const cantidad = vista.getUint16(fin + 10, true)
  let p = vista.getUint32(fin + 16, true)
  const entradas = new Map<string, Entrada>()
  const decodificar = new TextDecoder()
  for (let i = 0; i < cantidad; i++) {
    if (p + 46 > bytes.length || vista.getUint32(p, true) !== 0x02014b50) throw new ErrorExcel('El archivo no es un Excel válido')
    const largoNombre = vista.getUint16(p + 28, true)
    const nombre = decodificar.decode(bytes.subarray(p + 46, p + 46 + largoNombre))
    entradas.set(nombre, {
      metodo: vista.getUint16(p + 10, true),
      comprimido: vista.getUint32(p + 20, true),
      descomprimido: vista.getUint32(p + 24, true),
      offsetLocal: vista.getUint32(p + 42, true),
    })
    p += 46 + largoNombre + vista.getUint16(p + 30, true) + vista.getUint16(p + 32, true)
  }
  return entradas
}

async function extraer(bytes: Uint8Array, entrada: Entrada): Promise<string> {
  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const p = entrada.offsetLocal
  if (p + 30 > bytes.length || vista.getUint32(p, true) !== 0x04034b50) throw new ErrorExcel('El archivo no es un Excel válido')
  const inicio = p + 30 + vista.getUint16(p + 26, true) + vista.getUint16(p + 28, true)
  const datos = bytes.slice(inicio, inicio + entrada.comprimido)
  if (entrada.metodo === 0) return new TextDecoder().decode(datos)
  if (entrada.metodo !== 8) throw new ErrorExcel('El Excel usa una compresión que no se puede leer')
  // Un zip chico puede descomprimir a gigas (zip bomb): se corta al pasar el tope, sin creerle al tamaño declarado.
  const lector = new Blob([datos]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
  const partes: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await lector.read()
    if (done) break
    total += value.length
    if (total > MAX_DESCOMPRIMIDO) {
      await lector.cancel()
      throw new ErrorExcel('El Excel es demasiado grande')
    }
    partes.push(value)
  }
  const todo = new Uint8Array(total)
  let desde = 0
  for (const parte of partes) {
    todo.set(parte, desde)
    desde += parte.length
  }
  return new TextDecoder().decode(todo)
}

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

function decodificarXml(texto: string): string {
  return texto.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (entera, codigo: string) => {
    if (codigo.startsWith('#x') || codigo.startsWith('#X')) return String.fromCodePoint(parseInt(codigo.slice(2), 16))
    if (codigo.startsWith('#')) return String.fromCodePoint(parseInt(codigo.slice(1), 10))
    return ENTIDADES[codigo] ?? entera
  })
}

// Todo el texto de los <t> de un nodo (un texto con formatos mezclados viene partido en varios).
function textoDe(xml: string): string {
  return [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => decodificarXml(m[1])).join('')
}

// "AB12" → 27
function indiceColumna(referencia: string): number {
  const letras = referencia.match(/^[A-Z]+/)?.[0] ?? 'A'
  return [...letras].reduce((total, letra) => total * 26 + letra.charCodeAt(0) - 64, 0) - 1
}

async function rutaPrimeraHoja(bytes: Uint8Array, entradas: Map<string, Entrada>): Promise<string> {
  const libro = entradas.get('xl/workbook.xml')
  const relaciones = entradas.get('xl/_rels/workbook.xml.rels')
  if (libro && relaciones) {
    const id = (await extraer(bytes, libro)).match(/<sheet\s[^>]*r:id="([^"]+)"/)?.[1]
    const rels = await extraer(bytes, relaciones)
    const destino = [...rels.matchAll(/<Relationship\s[^>]*>/g)].map((m) => m[0]).find((r) => r.includes(`Id="${id}"`))
    const target = destino?.match(/Target="([^"]+)"/)?.[1]
    if (target) return target.startsWith('/') ? target.slice(1) : `xl/${target}`
  }
  return 'xl/worksheets/sheet1.xml'
}

export async function leerExcel(bytes: Uint8Array): Promise<string[][]> {
  const entradas = entradasDelZip(bytes)
  if (!entradas.has('xl/workbook.xml')) throw new ErrorExcel('El archivo no es un Excel (.xlsx)')

  const compartidas = entradas.get('xl/sharedStrings.xml')
  const textos = compartidas ? [...(await extraer(bytes, compartidas)).matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textoDe(m[1])) : []

  const hoja = entradas.get(await rutaPrimeraHoja(bytes, entradas))
  if (!hoja) throw new ErrorExcel('El Excel no tiene hojas')
  const xml = await extraer(bytes, hoja)

  return [...xml.matchAll(/<row[\s>][\s\S]*?<\/row>/g)].map(([fila]) => {
    const celdas: string[] = []
    for (const [, atributos, contenido = ''] of fila.matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const columna = indiceColumna(atributos.match(/r="([A-Z]+)\d+"/)?.[1] ?? String.fromCharCode(65 + celdas.length))
      const tipo = atributos.match(/t="(\w+)"/)?.[1]
      const valor = contenido.match(/<v>([\s\S]*?)<\/v>/)?.[1]
      let texto = ''
      if (tipo === 's' && valor !== undefined) texto = textos[Number(valor)] ?? ''
      else if (tipo === 'inlineStr') texto = textoDe(contenido)
      else if (valor !== undefined) texto = decodificarXml(valor)
      celdas[columna] = texto.trim()
    }
    return Array.from(celdas, (celda) => celda ?? '')
  })
}
