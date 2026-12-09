import { olvidarUltimoContado } from './cajas'
import { db } from './db'
import { guardarToken, kioskoDelToken } from './sesion'
import { sincronizar } from './sincronizacion'

// Lo guardado en el dispositivo es de un solo kiosko. Al entrar a otro se borra antes de
// sincronizar: si no, las ventas pendientes del anterior se subirían al nuevo.
export async function entrarConToken(token: string) {
  const nuevo = kioskoDelToken(token)
  const actual = await db.kiosko.toCollection().first()
  if (nuevo && actual && actual.id !== nuevo) await borrarDatosLocales()
  guardarToken(token)
  void sincronizar()
}

async function borrarDatosLocales() {
  await db.transaction('rw', db.tables, () => Promise.all(db.tables.map((tabla) => tabla.clear())))
  olvidarUltimoContado()
}
