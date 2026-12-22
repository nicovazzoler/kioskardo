// El orden de las claves no importa: un objeto armado en el dispositivo y el mismo del servidor son iguales.
export function iguales(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null || Array.isArray(a) !== Array.isArray(b)) return false
  const claves = Object.keys(a)
  if (claves.length !== Object.keys(b).length) return false
  return claves.every((clave) => iguales((a as Record<string, unknown>)[clave], (b as Record<string, unknown>)[clave]))
}
