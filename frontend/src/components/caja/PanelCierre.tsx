import { useState } from 'react'
import { conMiles, formatearPesosCorto, parsearPesos, sinMiles } from '../../lib/dinero'
import { Avatar } from '../Avatar'
import { Diferencia } from './Diferencia'

interface Props {
  conTitulo?: boolean
  esperado: number
  // Quién queda como el que cerró. null si el turno no tiene a nadie anotado.
  cierra: { id: string; nombre: string } | null
  alCambiarQuienCierra: (() => void) | null
  alConfirmar: (montoContado: number, nota: string | null) => void
}

// Arqueo: se cuenta el efectivo del cajón y la app lo compara con lo que debería haber.
export function PanelCierre({ conTitulo = true, esperado, cierra, alCambiarQuienCierra, alConfirmar }: Props) {
  const [texto, setTexto] = useState('')
  const [nota, setNota] = useState('')
  const tocado = texto.trim() !== ''
  const leido = tocado ? parsearPesos(texto) : 0
  const contado = leido ?? 0

  const confirmar = () => {
    if (!tocado || leido === null) return
    if (confirm(`¿Cerrar el turno con ${formatearPesosCorto(contado)} contados?`)) alConfirmar(contado, nota.trim() || null)
  }

  return (
    <div className="flex flex-col">
      <div className="papel flex -rotate-1 flex-col gap-4 px-6 pt-5 pb-14 font-mono text-[13px]">
        <div className="text-center">
          {conTitulo && <h2 className="font-semibold tracking-[0.12em]">ARQUEO DEL TURNO</h2>}
          <p className="text-[11px] text-papel-tenue">Contá la plata del cajón</p>
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-[11px] tracking-[0.08em] text-papel-tenue">EFECTIVO EN EL CAJÓN</span>
          <span className={`flex items-baseline gap-2 border-b-2 ${leido === null ? 'border-papel-rojo' : 'border-papel-tinta'}`}>
            <span aria-hidden="true" className="font-display text-[28px] text-papel-tenue">$</span>
            <input
              value={conMiles(texto)}
              onChange={(e) => setTexto(sinMiles(texto, e.target.value))}
              inputMode="decimal"
              placeholder="0"
              aria-label="Efectivo en el cajón"
              className="min-w-0 flex-1 bg-transparent py-1 font-display text-[40px] leading-none outline-none placeholder:text-papel-tenue"
            />
          </span>
          {leido === null && <span className="font-sans text-xs text-papel-rojo">Ese monto no se entiende.</span>}
        </label>

        <div aria-hidden="true" className="border-t-2 border-dashed border-papel-tenue/40" />

        <div className="flex flex-col gap-1">
          <p className="flex justify-between">
            <span>DEBERÍA HABER</span>
            <span>{formatearPesosCorto(esperado)}</span>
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
        <button type="button" onClick={confirmar} disabled={!tocado || leido === null} className="sello -mt-12 h-[136px] w-[136px]">
          <span className="font-display text-[32px] leading-none italic">Cerrar</span>{' '}
          <span className="mt-1 font-mono text-xs font-semibold tracking-[0.08em]">LA CAJA</span>
        </button>
      </div>
    </div>
  )
}
