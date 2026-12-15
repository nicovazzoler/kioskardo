// Fondo un poco más claro y sin borde: se reconoce como campo sin parecer una caja.
export function claseInput(conError = false) {
  return `w-full min-w-0 rounded-xl bg-elevado px-3.5 py-2.5 text-base text-tinta placeholder:text-apagado outline-none ring-1 ring-inset focus:ring-acento ${
    conError ? 'ring-error' : 'ring-transparent'
  }`
}

// El único botón relleno de cada pantalla: el resto son texto.
export const botonPrimario = 'rounded-full bg-tinta font-bold text-fondo hover:bg-white disabled:opacity-40'

export const botonSecundario = 'rounded-full font-semibold text-tinta-suave hover:bg-elevado hover:text-tinta disabled:opacity-40'

// Una opción de un grupo (medio de pago, unidad, filtro): la elegida se subraya con el acento.
export function claseOpcion(elegida: boolean) {
  return elegida ? 'font-semibold text-tinta shadow-[inset_0_-2px_0_var(--color-acento)]' : 'text-tenue hover:text-tinta'
}

// Rótulos chicos en mayúsculas: estados ("EN LÍNEA"), medios de pago en las listas, encabezados de tabla.
export const rotulo = 'text-[11px] font-bold tracking-[0.1em] uppercase'

// Opción suelta en píldora (filtro, motivo): la elegida va con el acento.
export function claseChip(elegida: boolean) {
  return `inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition ${
    elegida ? 'bg-acento text-fondo' : 'bg-tarjeta text-tinta-suave hover:text-tinta'
  }`
}

// Botón de un control segmentado: va dentro de un contenedor `rounded-xl bg-fondo p-1`.
export function claseSegmento(elegido: boolean) {
  return `h-9 rounded-[9px] text-sm font-semibold transition ${elegido ? 'bg-elevado text-tinta' : 'text-tenue hover:text-tinta'}`
}
