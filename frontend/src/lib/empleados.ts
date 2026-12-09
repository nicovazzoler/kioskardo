import { useLiveQuery } from 'dexie-react-hooks'
import { hashearCodigo } from './codigoAdmin'
import { db } from './db'
import type { Empleado } from './modelos'
import { encolar } from './sincronizacion'

// Todos, también los de baja: el historial necesita sus nombres.
export function useEmpleados() {
  return useLiveQuery(() => db.empleados.orderBy('nombre').toArray(), [])
}

export async function guardarEmpleado(empleado: Empleado) {
  await db.empleados.put(empleado)
  const { id, ...cuerpo } = empleado
  await encolar('PUT', `/empleados/${id}`, cuerpo, 'empleados')
}

// null quita el PIN: elegirlo para atender deja de pedir nada.
export async function ponerPin(empleado: Empleado, pin: string | null) {
  await guardarEmpleado({ ...empleado, pin_hash: pin === null ? null : await hashearCodigo(empleado.id, pin) })
}

export async function pinCorrecto(empleado: Empleado, pin: string): Promise<boolean> {
  return empleado.pin_hash !== null && (await hashearCodigo(empleado.id, pin)) === empleado.pin_hash
}
