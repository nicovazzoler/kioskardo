import { useState, type FormEvent } from 'react'
import { registrarMovimiento } from '../../lib/cajas'
import { conMiles, parsearPesos, sinMiles } from '../../lib/dinero'
import { botonPrimario, claseInput } from '../../lib/estilos'
import type { TipoMovimientoCaja } from '../../lib/modelos'
import { Modal } from '../Modal'

const SUGERENCIAS: Record<TipoMovimientoCaja, string[]> = {
  egreso: ['Pago a proveedor', 'Retiro', 'Gastos'],
  ingreso: ['Cambio', 'Aporte'],
}

interface Props {
  cajaId: string
  tipo: TipoMovimientoCaja
  alCerrar: () => void
}

// Plata que entra o sale del cajón sin ser una venta.
export function ModalMovimiento({ cajaId, tipo, alCerrar }: Props) {
  const [texto, setTexto] = useState('')
  const [motivo, setMotivo] = useState('')
  const monto = parsearPesos(texto)
  const valido = !!monto && !!motivo.trim()

  const confirmar = async (evento: FormEvent) => {
    evento.preventDefault()
    if (!valido) return
    await registrarMovimiento(cajaId, tipo, monto, motivo.trim())
    alCerrar()
  }

  return (
    <Modal titulo={tipo === 'ingreso' ? 'Ingreso de efectivo' : 'Egreso de efectivo'} alCerrar={alCerrar}>
      <form onSubmit={confirmar} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs text-tenue">Monto</span>
          <span className="flex items-baseline gap-2">
            <span className={`shrink-0 text-3xl font-extrabold whitespace-nowrap ${tipo === 'ingreso' ? 'text-ok' : 'text-error'}`}>{tipo === 'ingreso' ? '+' : '−'} $</span>
            <input
              autoFocus
              value={conMiles(texto)}
              onChange={(e) => setTexto(sinMiles(texto, e.target.value))}
              inputMode="decimal"
              placeholder="0"
              className="w-full min-w-0 bg-transparent text-5xl font-extrabold tracking-tight outline-none placeholder:text-apagado"
            />
          </span>
        </label>
        <div className="flex flex-col gap-2">
          <span className="text-xs text-tenue">Motivo</span>
          <div className="flex flex-wrap gap-2">
            {SUGERENCIAS[tipo].map((sugerencia) => (
              <button
                key={sugerencia}
                type="button"
                onClick={() => setMotivo(sugerencia)}
                aria-pressed={motivo === sugerencia}
                className={`h-9 rounded-full px-3.5 text-sm font-semibold transition ${motivo === sugerencia ? 'bg-acento text-fondo' : 'bg-elevado text-tinta-suave hover:text-tinta'}`}
              >
                {sugerencia}
              </button>
            ))}
          </div>
          <input value={motivo} onChange={(e) => setMotivo(e.target.value)} className={claseInput()} placeholder="O escribí el motivo" aria-label="Motivo" />
        </div>
        <button type="submit" disabled={!valido} className={`${botonPrimario} mt-1 h-[52px] text-base font-extrabold`}>
          Guardar {tipo}
        </button>
      </form>
    </Modal>
  )
}
