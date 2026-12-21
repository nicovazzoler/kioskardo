import { useState } from 'react'
import { conMiles, formatearPesosCorto, parsearPesos, sinMiles } from '../../lib/dinero'
import { letraQueEntra } from '../../lib/estilos'
import { Avatar } from '../Avatar'
import { Diferencia } from './Diferencia'

// En centavos, del más grande al más chico.
const BILLETES = [2000000, 1000000, 200000, 100000, 50000, 20000, 10000]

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
    <div className="flex flex-col">
      <div className="papel flex -rotate-1 flex-col gap-4 px-6 pt-5 pb-14 font-mono text-[13px]">
        <div className="text-center">
          {conTitulo && <h2 className="font-semibold tracking-[0.12em]">ARQUEO DEL TURNO</h2>}
          <p className="text-[11px] text-papel-tenue">Contá los billetes del cajón</p>
        </div>

        <ul className="flex flex-col">
          {BILLETES.map((billete) => {
            const cantidad = cantidades[billete] ?? 0
            const nombre = formatearPesosCorto(billete)
            return (
              <li key={billete} className="flex h-9 items-center gap-1.5">
                <span className="w-[72px] shrink-0">{nombre}</span>
                <BotonBillete etiqueta={`Un billete menos de ${nombre}`} alTocar={() => cambiar(billete, -1)}>
                  −
                </BotonBillete>
                <span className="w-7 text-center text-[15px] font-semibold">{cantidad}</span>
                <BotonBillete etiqueta={`Un billete más de ${nombre}`} alTocar={() => cambiar(billete, 1)}>
                  +
                </BotonBillete>
                <span className={`min-w-0 flex-1 truncate text-right ${cantidad ? '' : 'text-papel-tenue'}`}>{formatearPesosCorto(billete * cantidad)}</span>
              </li>
            )
          })}
        </ul>

        <label className="flex items-baseline gap-3">
          <span className="shrink-0 text-[11px] tracking-[0.08em] text-papel-tenue">MONEDAS Y OTROS</span>
          <span className={`flex min-w-0 flex-1 items-baseline gap-1 border-b-2 ${montoSuelto === null ? 'border-papel-rojo' : 'border-papel-tinta'}`}>
            <span aria-hidden="true" className="text-papel-tenue">$</span>
            <input
              value={conMiles(suelto)}
              onChange={(e) => setSuelto(sinMiles(suelto, e.target.value))}
              inputMode="decimal"
              placeholder="0"
              aria-label="Monedas y otros billetes"
              className="min-w-0 flex-1 bg-transparent py-1 text-right text-[15px] outline-none placeholder:text-papel-tenue"
            />
          </span>
        </label>

        <div aria-hidden="true" className="border-t-2 border-dashed border-papel-tenue/40" />

        <div className="flex flex-col gap-1">
          <p className="flex justify-between">
            <span>DEBERÍA HABER</span>
            <span>{formatearPesosCorto(esperado)}</span>
          </p>
          <p className="@container flex items-baseline justify-between gap-3">
            <span className="font-semibold tracking-[0.1em]">CONTADO</span>
            <span key={contado} style={letraQueEntra(formatearPesosCorto(contado), 44, '70cqi')} className="origin-right animate-pulso font-display leading-none whitespace-nowrap">
              {formatearPesosCorto(contado)}
            </span>
          </p>
          {tocado && (
            <p className="text-right">
              <Diferencia monto={contado - esperado} enPapel />
            </p>
          )}
        </div>

        <textarea
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          rows={2}
          className="w-full resize-none border-b-2 border-papel-tinta/40 bg-transparent font-sans text-sm outline-none placeholder:text-papel-tenue focus:border-papel-tinta"
          placeholder="Nota (opcional): ej. faltante por un vuelto mal dado"
        />

        {cierra ? (
          <p className="flex items-center gap-2.5 font-sans text-sm">
            <Avatar id={cierra.id} nombre={cierra.nombre} tamano={28} />
            <span className="flex-1">
              Cierra <b>{cierra.nombre}</b>
            </span>
            {alCambiarQuienCierra && (
              <button type="button" onClick={alCambiarQuienCierra} className="min-h-9 font-semibold text-papel-rojo hover:underline">
                Cambiar
              </button>
            )}
          </p>
        ) : (
          alCambiarQuienCierra && (
            <button type="button" onClick={alCambiarQuienCierra} className="min-h-9 self-start font-sans text-sm font-semibold text-papel-rojo hover:underline">
              Elegir quién cierra
            </button>
          )
        )}
      </div>

      <div className="flex justify-end pr-2">
        <button type="button" onClick={confirmar} disabled={!tocado || montoSuelto === null} className="sello -mt-12 h-[136px] w-[136px]">
          <span className="font-display text-[32px] leading-none italic">Cerrar</span>{' '}
          <span className="mt-1 font-mono text-xs font-semibold tracking-[0.08em]">LA CAJA</span>
        </button>
      </div>
    </div>
  )
}

function BotonBillete({ etiqueta, alTocar, children }: { etiqueta: string; alTocar: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={alTocar}
      aria-label={etiqueta}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-papel-tinta/50 font-sans text-base leading-none hover:border-papel-tinta"
    >
      {children}
    </button>
  )
}
