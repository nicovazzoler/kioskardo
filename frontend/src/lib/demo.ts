import type { Kiosko } from './modelos'
import { pedirApi } from './api'
import { db } from './db'
import { sincronizar } from './sincronizacion'

// backend/app/demo.py lo pone al reiniciar: si cambia allá, cambiarlo acá.
export const CODIGO_DEMO = '1234'

// Lo pendiente de este dispositivo apunta a datos que el reinicio borra: se descarta y se baja todo.
export async function reiniciarDemo() {
  await pedirApi<Kiosko>('/kiosko/reiniciar-demo', { method: 'POST' })
  await db.pendientes.clear()
  await sincronizar()
}
