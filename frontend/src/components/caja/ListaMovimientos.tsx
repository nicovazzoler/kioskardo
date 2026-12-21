import { formatearPesosCorto } from '../../lib/dinero'
import { formatearHora } from '../../lib/fechas'
import type { MovimientoCaja } from '../../lib/modelos'

export function ListaMovimientos({ movimientos }: { movimientos: MovimientoCaja[] }) {
  if (movimientos.length === 0) return <p className="py-6 text-tenue">No hubo ingresos ni egresos.</p>

  return (
    <ul className="flex flex-col">
      {movimientos.map((m) => {
        const ingreso = m.tipo === 'ingreso'
        return (
          <li key={m.id} className="flex min-h-11 items-baseline gap-3">
            <span className="shrink-0 font-mono text-xs text-tenue">{formatearHora(m.creado_en)}</span>
            <span className="min-w-0 break-words">
              {m.motivo} <span className="text-tenue">· {ingreso ? 'ingreso' : 'egreso'}</span>
            </span>
            <span aria-hidden="true" className="puntos" />
            <span className={`shrink-0 font-mono text-sm ${ingreso ? 'text-ok' : 'text-acento'}`}>
              {ingreso ? '+' : '−'}
              {formatearPesosCorto(m.monto)}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
