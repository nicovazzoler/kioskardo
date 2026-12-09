import { olvidarUltimoContado } from './cajas'
import { db } from './db'
import { guardarEsteDispositivo, type Dispositivo } from './dispositivo'
import { guardarToken, kioskoDelToken, leerToken } from './sesion'
import { sincronizar } from './sincronizacion'

export class HayPendientes extends Error {
  constructor() {
    super('Quedan ventas de otro local sin subir. Conectate a internet un momento para que se suban y probá de nuevo.')
  }
}

// Lo guardado en el dispositivo es de un solo kiosko. Al entrar a otro se borra antes de
// sincronizar: si no, las ventas pendientes del anterior se subirían al nuevo.
export async function entrarConToken(token: string, dispositivo: Dispositivo | null = null) {
  const nuevo = kioskoDelToken(token)
  const actual = await db.kiosko.toCollection().first()
  if (nuevo && actual && actual.id !== nuevo) {
    await subirLoDelAnterior()
    await borrarDatosLocales()
  }
  guardarToken(token)
  guardarEsteDispositivo(dispositivo)
  void sincronizar()
}

// Con el token anterior todavía guardado: el backend acepta subidas de un dispositivo desvinculado.
async function subirLoDelAnterior() {
  if (leerToken()) await sincronizar()
  if ((await db.pendientes.filter((p) => !p.error).count()) > 0) throw new HayPendientes()
}

async function borrarDatosLocales() {
  await db.transaction('rw', db.tables, () => Promise.all(db.tables.map((tabla) => tabla.clear())))
  olvidarUltimoContado()
}
