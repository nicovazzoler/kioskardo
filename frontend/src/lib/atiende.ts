import { useSyncExternalStore } from 'react'
import type { Presencia, Venta } from './modelos'
import { usePresencias } from './turnos'

// Quién atiende es de este dispositivo: dos cajas del mismo turno pueden tener a personas distintas.
interface Eleccion {
  caja_id: string
  empleado_id: string
}

const CLAVE = 'kioskardo:atiende'
const oyentes = new Set<() => void>()
let eleccion = leerEleccion()

function leerEleccion(): Eleccion | null {
  try {
    const texto = localStorage.getItem(CLAVE)
    return texto ? (JSON.parse(texto) as Eleccion) : null
  } catch {
    return null
  }
}

export function elegirQuienAtiende(cajaId: string, empleadoId: string) {
  eleccion = { caja_id: cajaId, empleado_id: empleadoId }
  try {
    localStorage.setItem(CLAVE, JSON.stringify(eleccion))
  } catch {
    // Sin almacenamiento dura hasta recargar la página.
  }
  oyentes.forEach((oyente) => oyente())
}

export interface Atiende {
  empleadoId: string | null
  // Los que siguen en el turno: entre ellos se elige quién atiende.
  presentes: string[]
}

// Vale lo elegido si es de este turno y la persona sigue. Si no, con una sola persona atiende ella.
export function resolverAtiende(elegido: Eleccion | null, cajaId: string, presencias: Presencia[]): Atiende {
  const presentes = [...new Set(presencias.filter((p) => p.salida === null).map((p) => p.empleado_id))]
  if (elegido?.caja_id === cajaId && presentes.includes(elegido.empleado_id)) return { empleadoId: elegido.empleado_id, presentes }
  return { empleadoId: presentes.length === 1 ? presentes[0] : null, presentes }
}

// undefined mientras cargan las presencias.
export function useAtiende(cajaId: string | undefined): Atiende | undefined {
  const presencias = usePresencias(cajaId)
  const elegido = useSyncExternalStore(
    (oyente) => {
      oyentes.add(oyente)
      return () => oyentes.delete(oyente)
    },
    () => eleccion,
  )
  if (!cajaId || !presencias) return undefined
  return resolverAtiende(elegido, cajaId, presencias)
}

// Total y cantidad de ventas de cada uno, sin las anuladas ni las que no tienen a nadie.
export function vendidoPorEmpleado(ventas: Venta[]): Map<string, { total: number; ventas: number }> {
  const resultado = new Map<string, { total: number; ventas: number }>()
  for (const venta of ventas) {
    if (venta.anulada || !venta.empleado_id) continue
    const actual = resultado.get(venta.empleado_id) ?? { total: 0, ventas: 0 }
    resultado.set(venta.empleado_id, { total: actual.total + venta.total, ventas: actual.ventas + 1 })
  }
  return resultado
}
