import type { EntityTable, IDType } from 'dexie'
import { ErrorApi, extraerMensaje, pedirApi } from './api'
import { db, type Pendiente } from './db'
import { iguales } from './iguales'
import type { Caja, Empleado, Kiosko, MovimientoCaja, Presencia, Producto, Promo, Venta } from './modelos'

const INTERVALO_MS = 15_000

let enCurso: Promise<void> | null = null
let repetir = false

export async function encolar(
  metodo: Pendiente['metodo'],
  ruta: string,
  cuerpo: unknown,
  destino: Pendiente['destino'],
) {
  await db.pendientes.add({ metodo, ruta, cuerpo, destino, creado_en: new Date().toISOString() })
  void sincronizar()
}

// Sube los pendientes en orden y, si no queda ninguno, baja los datos actualizados.
// Si ya hay una corriendo, devuelve esa y se repite al terminar: lo encolado mientras tanto no espera al próximo ciclo.
export function sincronizar(): Promise<void> {
  if (enCurso) {
    repetir = true
    return enCurso
  }
  enCurso = subirPendientes()
    .then((quedanPendientes) => (quedanPendientes ? undefined : bajarDatos()))
    .catch(() => {
      // Sin conexión o servidor caído: se reintenta en el próximo ciclo.
    })
    .finally(() => {
      enCurso = null
      if (repetir) {
        repetir = false
        void sincronizar()
      }
    })
  return enCurso
}

async function subirPendientes(): Promise<boolean> {
  const pendientes = await db.pendientes.filter((p) => !p.error).sortBy('seq')
  for (const pendiente of pendientes) {
    try {
      const respuesta = await pedirApi<never>(pendiente.ruta, {
        method: pendiente.metodo,
        body: JSON.stringify(pendiente.cuerpo),
      })
      const tabla = db[pendiente.destino]
      await db.transaction('rw', tabla, db.pendientes, async () => {
        await tabla.put(respuesta)
        await db.pendientes.delete(pendiente.seq!)
      })
    } catch (error) {
      // Un 401 no es un rechazo de los datos: falta la clave, y se vuelve a intentar después de ingresarla.
      const esRechazo = error instanceof ErrorApi && error.status >= 400 && error.status < 500 && error.status !== 401
      if (!esRechazo) throw error
      await db.pendientes.update(pendiente.seq!, { error: extraerMensaje(error) })
    }
  }
  return (await db.pendientes.filter((p) => !p.error).count()) > 0
}

interface Sincronizacion {
  hasta: string
  productos_completos: boolean
  ventas_completas: boolean
  kiosko: Kiosko
  productos: Producto[]
  promos: Promo[]
  empleados: Empleado[]
  caja: Caja | null
  ventas: Venta[]
  movimientos: MovimientoCaja[]
  presencias: Presencia[]
}

const HASTA = 'sincronizado_hasta'

async function bajarDatos() {
  const [hasta, caja] = await Promise.all([db.meta.get(HASTA), db.cajas.toCollection().first()])
  const parametros = new URLSearchParams()
  if (hasta) parametros.set('desde', hasta.valor)
  if (caja) parametros.set('caja', caja.id)
  const datos = await pedirApi<Sincronizacion>(`/sincronizar?${parametros}`)

  const tablas = [db.kiosko, db.productos, db.promos, db.empleados, db.cajas, db.ventas, db.movimientosCaja, db.presencias, db.pendientes, db.meta]
  await db.transaction('rw', tablas, async () => {
    // Si mientras bajaban los datos se hizo un cambio local, no se pisa: se baja en el próximo ciclo.
    if ((await db.pendientes.filter((p) => !p.error).count()) > 0) return
    await reemplazar(db.kiosko, [datos.kiosko])
    await (datos.productos_completos ? reemplazar : actualizar)(db.productos, datos.productos)
    await reemplazar(db.promos, datos.promos)
    await reemplazar(db.empleados, datos.empleados)
    // Localmente solo interesa la caja abierta; si se cerró en otro dispositivo, desaparece.
    await reemplazar(db.cajas, datos.caja ? [datos.caja] : [])
    await (datos.ventas_completas ? reemplazar : actualizar)(db.ventas, datos.ventas)
    await reemplazar(db.movimientosCaja, datos.movimientos)
    await reemplazar(db.presencias, datos.presencias)
    await db.meta.put({ clave: HASTA, valor: datos.hasta })
  })
}

// Escribe solo las filas distintas de las que ya hay: si no cambió nada, las pantallas no se vuelven a dibujar.
async function actualizar<T extends { id: string }>(tabla: EntityTable<T, 'id'>, filas: T[]) {
  const actuales = await tabla.bulkGet(filas.map((fila) => fila.id as IDType<T, 'id'>))
  const distintas = filas.filter((fila, i) => !iguales(actuales[i], fila))
  if (distintas.length > 0) await tabla.bulkPut(distintas)
}

// Como actualizar, y además borra las filas que ya no vienen.
async function reemplazar<T extends { id: string }>(tabla: EntityTable<T, 'id'>, filas: T[]) {
  const vienen = new Set(filas.map((fila) => fila.id))
  const sobran = (await tabla.toCollection().primaryKeys()).filter((id) => !vienen.has(id))
  if (sobran.length > 0) await tabla.bulkDelete(sobran)
  await actualizar(tabla, filas)
}

// Vuelve a traer el catálogo para deshacer lo que se había aplicado localmente.
export async function descartarRechazados() {
  await db.pendientes.filter((p) => !!p.error).delete()
  // Lo aplicado localmente no cambió en el servidor: sin borrar el "hasta" no volvería.
  await db.meta.delete(HASTA)
  await sincronizar()
}

export function iniciarSincronizacion() {
  void sincronizar()
  setInterval(() => void sincronizar(), INTERVALO_MS)
  window.addEventListener('online', () => void sincronizar())
}
