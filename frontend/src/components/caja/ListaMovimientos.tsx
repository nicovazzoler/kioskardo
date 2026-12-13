import { formatearPesosCorto } from '../../lib/dinero'
import { formatearHora } from '../../lib/fechas'
import type { MovimientoCaja } from '../../lib/modelos'

export function ListaMovimientos({ movimientos }: { movimientos: MovimientoCaja[] }) {
  if (movimientos.length === 0) return <p className="rounded-xl bg-tarjeta py-8 text-center text-tenue">No hubo ingresos ni egresos.</p>

  return (
    <ul className="flex flex-col gap-0.5">
      {movimientos.map((m) => {
        const ingreso = m.tipo === 'ingreso'
        return (
          <li key={m.id} className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-tarjeta">
            <span className="w-11 shrink-0 font-mono text-xs text-apagado">{formatearHora(m.creado_en)}</span>
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-lg font-bold ${ingreso ? 'bg-ok/15 text-ok' : 'bg-error/15 text-error'}`}>
              {ingreso ? '+' : '−'}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-semibold">{m.motivo}</span>
              <span className="text-xs text-apagado">{ingreso ? 'Ingreso' : 'Egreso'}</span>
            </span>
            <span className={`font-bold ${ingreso ? 'text-ok' : 'text-error'}`}>
              {ingreso ? '+' : '−'} {formatearPesosCorto(m.monto)}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
