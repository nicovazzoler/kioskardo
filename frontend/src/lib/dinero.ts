// Los montos viajan y se guardan como enteros en centavos: 150050 = $1.500,50.
// Así se evitan errores de redondeo tipo 0.1 + 0.2 = 0.30000000000000004.

const formateador = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
})

export function formatearPesos(centavos: number): string {
  return formateador.format(centavos / 100)
}

const formateadorSinCentavos = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  maximumFractionDigits: 0,
})

// Para la pantalla: "$ 2.500" en vez de "$ 2.500,00". Si hay centavos, se muestran.
export function formatearPesosCorto(centavos: number): string {
  return centavos % 100 === 0 ? formateadorSinCentavos.format(centavos / 100) : formatearPesos(centavos)
}

// Texto para precargar un input de precio: 150050 -> "1500,50", 150000 -> "1500".
export function centavosATexto(centavos: number | null): string {
  if (centavos === null) return ''
  const pesos = centavos / 100
  return Number.isInteger(pesos) ? String(pesos) : pesos.toFixed(2).replace('.', ',')
}

// Lo que se muestra en un campo de monto: "72475" -> "72.475". Si ya tiene puntos, queda como está.
export function conMiles(texto: string): string {
  const partes = /^(\d+)(,\d*)?$/.exec(texto)
  if (!partes) return texto
  return partes[1].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (partes[2] ?? '')
}

// Del valor que devuelve el campo al texto guardado. Los puntos que agregó conMiles se sacan;
// si no había agregado ninguno, el punto lo escribió la persona y se respeta.
export function sinMiles(anterior: string, nuevo: string): string {
  return conMiles(anterior) === anterior ? nuevo : nuevo.replace(/\./g, '')
}

// "1.500,50" o "1500.5" -> centavos. null si no es válido.
// $ 999.999.999.999,99. Más arriba, sumar o multiplicar montos se pasa de los enteros exactos de JS
// (Number.MAX_SAFE_INTEGER) y empiezan a cambiar los centavos.
export const MAXIMO_CENTAVOS = 99_999_999_999_999

export function parsearPesos(texto: string): number | null {
  let limpio = texto.replace(/[\s$]/g, '')
  if (!limpio) return null

  if (limpio.includes(',')) {
    limpio = limpio.replace(/\./g, '').replace(',', '.')
  } else if (/^\d{1,3}(\.\d{3})+$/.test(limpio)) {
    // "1.500" o "1.500.000": en Argentina el punto sin coma son miles.
    limpio = limpio.replace(/\./g, '')
  }

  if (!/^\d+(\.\d{1,2})?$/.test(limpio)) return null
  const centavos = Math.round(Number(limpio) * 100)
  return centavos > MAXIMO_CENTAVOS ? null : centavos
}
