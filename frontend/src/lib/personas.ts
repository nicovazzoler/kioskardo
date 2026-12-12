const COLORES = ['bg-rosa', 'bg-manteca', 'bg-lavanda', 'bg-celeste', 'bg-damasco', 'bg-salvia']

// Sale del id y no del orden de la lista: cada persona tiene siempre el mismo color.
export function colorDePersona(id: string): string {
  let suma = 0
  for (const letra of id) suma = (suma * 31 + letra.charCodeAt(0)) >>> 0
  return COLORES[suma % COLORES.length]
}

// "Ana López" -> "AL", "Leo" -> "LE".
export function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean)
  if (partes.length === 0) return '?'
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase()
  return (partes[0][0] + partes.at(-1)![0]).toUpperCase()
}
