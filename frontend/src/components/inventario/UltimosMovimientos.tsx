import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { pedirApi } from '../../lib/api'
import { formatearCantidad } from '../../lib/cantidad'
import { db } from '../../lib/db'
import { cuandoFue } from '../../lib/fechas'
import type { MovimientoStock, MovimientoStockCrear, Producto } from '../../lib/modelos'

const PUNTO = { compra: 'bg-salvia', merma: 'bg-damasco', ajuste: 'bg-celeste' }
const NOMBRE = { compra: 'Compra', merma: 'Merma', ajuste: 'Ajuste' }

interface Fila {
  id: string
  motivo: MovimientoStock['motivo']
  texto: string
  cuando: string
}

// Lo del servidor más lo cargado acá que todavía no subió, que va arriba.
export function UltimosMovimientos({ producto }: { producto: Producto }) {
  const ruta = `/productos/${producto.id}/movimientos-stock`
  const [subidos, setSubidos] = useState<{ ruta: string; movimientos: MovimientoStock[] | null } | null>(null)
  const pendientes = useLiveQuery(() => db.pendientes.filter((p) => p.ruta === ruta).toArray(), [ruta])
  const cantidadPendientes = pendientes?.length

  // Se vuelve a pedir cuando un pendiente termina de subir: recién ahí el servidor lo tiene.
  useEffect(() => {
    let vigente = true
    pedirApi<MovimientoStock[]>(`${ruta}?limite=5`)
      .then((movimientos) => vigente && setSubidos({ ruta, movimientos }))
      // Sin conexión queda lo que ya se había traído de este producto.
      .catch(() => vigente && setSubidos((previo) => (previo?.ruta === ruta ? previo : { ruta, movimientos: null })))
    return () => {
      vigente = false
    }
  }, [ruta, cantidadPendientes])

  const cantidad = (n: number) => `${formatearCantidad(n, producto.unidad)}${producto.unidad === 'unidad' ? ' u.' : ''}`
  const signo = (motivo: MovimientoStock['motivo']) => ({ compra: '+', merma: '−', ajuste: '=' })[motivo]

  const locales: Fila[] = (pendientes ?? []).toReversed().map((p) => {
    const { id, motivo, cantidad: n } = p.cuerpo as MovimientoStockCrear
    return { id, motivo, texto: `${NOMBRE[motivo]} ${signo(motivo)} ${cantidad(n)}`, cuando: p.error ? 'no se pudo subir' : 'sin subir' }
  })
  const actuales = subidos?.ruta === ruta ? subidos.movimientos : undefined
  const delServidor: Fila[] = (actuales ?? []).map((m) => ({
    id: m.id,
    motivo: m.motivo,
    texto: `${NOMBRE[m.motivo]} ${signo(m.motivo)} ${cantidad(m.motivo === 'ajuste' ? m.queda : Math.abs(m.cantidad))}`,
    cuando: cuandoFue(m.creado_en),
  }))
  const filas = [...locales, ...delServidor].slice(0, 5)

  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-xs text-tenue">Últimos movimientos</h3>
      {filas.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {filas.map((fila) => (
            <li key={fila.id} className="flex animate-entra items-center gap-2.5 text-[13px]">
              <span className={`h-2 w-2 shrink-0 rounded-full ${PUNTO[fila.motivo]}`} />
              <span className="min-w-0 flex-1 truncate">{fila.texto}</span>
              <span className="shrink-0 text-apagado">{fila.cuando}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[13px] text-apagado">
          {actuales === undefined ? 'Cargando…' : actuales === null ? 'Se ven con conexión.' : 'Todavía no hay compras, mermas ni ajustes.'}
        </p>
      )}
    </section>
  )
}
