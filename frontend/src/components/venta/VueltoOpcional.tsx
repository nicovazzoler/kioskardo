import { useState } from 'react'
import { conMiles, formatearPesosCorto, parsearPesos, sinMiles } from '../../lib/dinero'
import { letraQueEntra } from '../../lib/estilos'
import { sugerenciasDePago } from '../../lib/mediosPago'

interface Props {
  total: number
  recibido: number | null
  alCambiar: (recibido: number | null) => void
}

// Va sobre el papel del ticket. Solo efectivo, y opcional: sin tocar nada se cobra justo.
export function VueltoOpcional({ total, recibido, alCambiar }: Props) {
  const [otro, setOtro] = useState(false)
  const [texto, setTexto] = useState('')
  const sugerencias = sugerenciasDePago(total)

  const elegir = (monto: number) => {
    setOtro(false)
    alCambiar(recibido === monto ? null : monto)
  }

  const escribir = (valor: string) => {
    setTexto(valor)
    alCambiar(parsearPesos(valor))
  }

  const limpiar = () => {
    setOtro(false)
    setTexto('')
    alCambiar(null)
  }

  const claseMonto = (elegido: boolean) =>
    `min-h-9 underline-offset-4 ${elegido ? 'font-semibold text-papel-rojo underline decoration-2' : 'text-papel-tenue hover:text-papel-tinta'}`

  return (
    <div className="mt-1 space-y-1">
      <div className="flex flex-wrap items-center gap-x-3.5">
        <span className="text-[11px] tracking-[0.08em] text-papel-tenue">PAGA CON</span>
        {sugerencias.map((monto) => (
          <button key={monto} type="button" onClick={() => elegir(monto)} className={claseMonto(!otro && recibido === monto)}>
            {formatearPesosCorto(monto)}
          </button>
        ))}
        <button type="button" onClick={() => (otro ? limpiar() : setOtro(true))} className={claseMonto(otro)}>
          Otro
        </button>
      </div>

      {otro && (
        <label className="flex items-baseline gap-1 border-b-2 border-papel-tinta">
          <span aria-hidden="true" className="font-display text-xl text-papel-tenue">$</span>
          <input
            autoFocus
            value={conMiles(texto)}
            onChange={(e) => escribir(sinMiles(texto, e.target.value))}
            inputMode="decimal"
            placeholder="¿Con cuánto paga?"
            aria-label="Con cuánto paga"
            className="min-w-0 flex-1 bg-transparent py-1 font-display text-2xl text-papel-tinta outline-none placeholder:text-papel-tenue/70"
          />
        </label>
      )}

      {recibido !== null && (
        <p className="@container flex items-baseline gap-3">
          <span className="font-semibold tracking-[0.1em]">VUELTO</span>
          {recibido >= total ? (
            <span
              key={recibido}
              style={letraQueEntra(formatearPesosCorto(recibido - total), 30, '55cqi')}
              className="animate-pop font-display leading-none whitespace-nowrap text-papel-verde"
            >
              {formatearPesosCorto(recibido - total)}
            </span>
          ) : (
            <span className="font-semibold text-papel-rojo">NO ALCANZA</span>
          )}
          <button type="button" onClick={limpiar} className="ml-auto min-h-9 font-sans text-xs text-papel-tenue underline hover:text-papel-tinta">
            Quitar
          </button>
        </p>
      )}
    </div>
  )
}
