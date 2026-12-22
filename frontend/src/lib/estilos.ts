// Campo subrayado, sin caja: se escribe sobre la línea como en un formulario de papel.
export function claseInput(conError = false) {
  return `w-full min-w-0 border-b-2 bg-transparent px-0.5 py-2 text-base text-tinta placeholder:text-apagado outline-none focus:border-acento ${
    conError ? 'border-error' : 'border-linea'
  }`
}

// Para las pantallas sin sello (modales, formularios): la única píldora rellena de la pantalla.
export const botonPrimario = 'rounded-full bg-sello font-bold text-sello-tinta hover:bg-acento disabled:opacity-40'

export const botonSecundario = 'rounded-full font-semibold text-tinta-suave hover:bg-elevado hover:text-tinta disabled:opacity-40'

// Acción chica pegada a lo que modifica ("Vaciar el ticket", "Pausar producto"): texto con ícono, sin fondo.
export const accionChica = 'inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-tenue hover:text-tinta disabled:opacity-40'

// Una opción de un grupo (medio de pago, unidad): palabra suelta; la elegida va en cursiva roja ondulada.
export function claseOpcion(elegida: boolean) {
  return elegida ? 'onda' : 'text-tinta-suave hover:text-tinta'
}

// Rótulos chicos: encabezados de sección y de columna, estados.
export const rotulo = 'font-mono text-[11px] font-medium tracking-[0.08em] uppercase'

// Opción suelta (filtro, sección): palabra en serif; la elegida va en cursiva roja ondulada.
export function claseChip(elegida: boolean) {
  return `inline-flex min-h-11 shrink-0 items-center gap-1 font-display text-[22px] leading-none whitespace-nowrap transition ${
    elegida ? 'onda' : 'text-tinta-suave hover:text-tinta'
  }`
}

// Opción de un par o trío (unidad, motivo, alcance): como claseChip pero más chica, para formularios.
export function claseSegmento(elegido: boolean) {
  return `min-h-10 px-1 font-display text-lg leading-none transition ${elegido ? 'onda' : 'text-tinta-suave hover:text-tinta'}`
}

// Letra de un monto que nunca se corta: `maximo` px, o menos si así no entra en `ancho` (px o cqi).
// `em` es lo que ocupa cada carácter en esa fuente; con cqi, el padre tiene que ser `@container`.
export function letraQueEntra(texto: string, maximo: number, ancho: string, em = 0.5) {
  return { fontSize: `min(${maximo}px, calc(${ancho} / ${(texto.length * em).toFixed(2)}))` }
}

// Escalón de entrada de una fila de lista: tope de 150 ms en total, para que la pantalla se vea entera enseguida.
export const escalon = (indice: number) => ({ animationDelay: `${Math.min(indice, 6) * 25}ms` })
