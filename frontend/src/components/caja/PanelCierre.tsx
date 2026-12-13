import { useState } from 'react'
import { formatearPesosCorto, parsearPesos } from '../../lib/dinero'
import { botonPrimario, claseInput } from '../../lib/estilos'
import { InputPesos } from '../Campos'
import { Avatar } from '../Avatar'
import { Diferencia } from './Diferencia'

// En centavos, del más grande al más chico.
const BILLETES = [2000000, 1000000, 200000, 100000, 50000, 20000, 10000]

const COLOR_BILLETE: Record<number, string> = {
  2000000: 'bg-damasco',
  1000000: 'bg-celeste',
  200000: 'bg-salvia',
  100000: 'bg-manteca',
  50000: 'bg-lavanda',
  20000: 'bg-rosa',
  10000: 'bg-arena',
}

interface Props {
  conTitulo?: boolean
  esperado: number
  // Quién queda como el que cerró. null si el turno no tiene a nadie anotado.
  cierra: { id: string; nombre: string } | null
  alCambiarQuienCierra: (() => void) | null
  alConfirmar: (montoContado: number, nota: string | null) => void
}

// Arqueo: se cuentan los billetes del cajón y lo suelto aparte; la app suma y compara.
export function PanelCierre({ conTitulo = true, esperado, cierra, alCambiarQuienCierra, alConfirmar }: Props) {
  const [cantidades, setCantidades] = useState<Record<number, number>>({})
  const [suelto, setSuelto] = useState('')
  const [nota, setNota] = useState('')
  const montoSuelto = suelto.trim() ? parsearPesos(suelto) : 0
  const contado = BILLETES.reduce((suma, b) => suma + b * (cantidades[b] ?? 0), 0) + (montoSuelto ?? 0)
  const tocado = Object.values(cantidades).some((n) => n > 0) || suelto.trim() !== ''

  const cambiar = (billete: number, delta: number) => setCantidades((actual) => ({ ...actual, [billete]: Math.max(0, (actual[billete] ?? 0) + delta) }))

  const confirmar = () => {
    if (!tocado || montoSuelto === null) return
    if (confirm(`¿Cerrar el turno con ${formatearPesosCorto(contado)} contados?`)) alConfirmar(contado, nota.trim() || null)
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        {conTitulo && <h2 className="text-[22px] font-extrabold tracking-tight">Cerrar el turno</h2>}
        <p className="mt-1 text-[13px] text-tenue">Contá los billetes del cajón</p>
      </div>

      <ul className="flex flex-col gap-1">
        {BILLETES.map((billete) => {
          const cantidad = cantidades[billete] ?? 0
          const nombre = formatearPesosCorto(billete)
          return (
            <li key={billete} className="flex h-[38px] items-center gap-2">
              <span className={`w-[78px] rounded-lg py-1 text-center text-xs font-bold text-fondo ${COLOR_BILLETE[billete]}`}>{nombre}</span>
              <button
                type="button"
                onClick={() => cambiar(billete, -1)}
                aria-label={`Un billete menos de ${nombre}`}
                className="h-8 w-8 rounded-[9px] border border-borde text-base hover:bg-elevado"
              >
                −
              </button>
              <span className="w-7 text-center text-[15px] font-extrabold">{cantidad}</span>
              <button
                type="button"
                onClick={() => cambiar(billete, 1)}
                aria-label={`Un billete más de ${nombre}`}
                className="h-8 w-8 rounded-[9px] border border-borde text-base hover:bg-elevado"
              >
                +
              </button>
              <span className={`flex-1 text-right text-sm ${cantidad ? 'text-tinta-suave' : 'text-apagado'}`}>{formatearPesosCorto(billete * cantidad)}</span>
            </li>
          )
        })}
      </ul>

      <label className="flex items-center gap-3">
        <span className="shrink-0 text-[13px] text-tenue">Monedas y otros</span>
        <InputPesos valor={suelto} alCambiar={setSuelto} error={montoSuelto === null} placeholder="0" aria-label="Monedas y otros billetes" />
      </label>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-end justify-between">
          <span className="pb-1.5 text-[13px] text-tenue">Contado</span>
          <span key={contado} className="origin-bottom-right animate-pulso text-[40px] leading-none font-extrabold tracking-tight">
            {formatearPesosCorto(contado)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 text-[13px] text-tenue">
          <span>Tiene que haber {formatearPesosCorto(esperado)}</span>
          {tocado && <Diferencia monto={contado - esperado} />}
        </div>
      </div>

      <textarea value={nota} onChange={(e) => setNota(e.target.value)} rows={2} className={claseInput()} placeholder="Nota (opcional): ej. faltante por un vuelto mal dado" />

      {cierra ? (
        <div className="flex items-center gap-2.5 rounded-xl bg-elevado px-2.5 py-2">
          <Avatar id={cierra.id} nombre={cierra.nombre} tamano={30} />
          <span className="flex-1 text-sm">
            Cierra <b>{cierra.nombre}</b>
          </span>
          {alCambiarQuienCierra && (
            <button type="button" onClick={alCambiarQuienCierra} className="text-[13px] font-semibold text-acento hover:text-tinta">
              Cambiar
            </button>
          )}
        </div>
      ) : (
        alCambiarQuienCierra && (
          <button type="button" onClick={alCambiarQuienCierra} className="h-11 rounded-xl bg-elevado text-sm font-semibold text-acento hover:text-tinta">
            Elegir quién cierra
          </button>
        )
      )}

      <button type="button" onClick={confirmar} disabled={!tocado || montoSuelto === null} className={`${botonPrimario} h-[54px] text-[17px] font-extrabold`}>
        Cerrar caja
      </button>
    </div>
  )
}
