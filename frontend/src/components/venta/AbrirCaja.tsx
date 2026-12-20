import { useState, type FormEvent } from 'react'
import { abrirCaja, leerUltimoContado } from '../../lib/cajas'
import { centavosATexto, conMiles, formatearPesosCorto, parsearPesos, sinMiles } from '../../lib/dinero'
import { useEmpleados } from '../../lib/empleados'
import { botonPrimario, claseOpcion, claseSegmento, rotulo } from '../../lib/estilos'
import { unirConY } from '../../lib/texto'
import { TecladoMonto } from '../TecladoMonto'
import { ElegirEmpleados } from '../turnos/ElegirEmpleados'
import { ElegirQuienAtiende } from '../turnos/ElegirQuienAtiende'

interface Props {
  // Sin valor se sugiere lo que se contó al cerrar el último turno en este dispositivo.
  montoSugerido?: number | null
  alAbrir?: () => void
  // Al lado del resultado del cierre: sin título, en una sola columna.
  integrado?: boolean
}

// Para vender tiene que haber un turno (una caja) abierto: cada venta queda asociada a él.
export function AbrirCaja({ montoSugerido, alAbrir, integrado = false }: Props) {
  const empleados = useEmpleados()
  const [sugerido] = useState(() => montoSugerido ?? leerUltimoContado())
  const [texto, setTexto] = useState(() => (sugerido ? centavosATexto(sugerido) : ''))
  const [elegidos, setElegidos] = useState<string[]>([])
  const [quienAbre, setQuienAbre] = useState<string | null>(null)
  const [pidiendoPin, setPidiendoPin] = useState(false)
  const activos = (empleados ?? []).filter((e) => e.activo)
  const monto = texto.trim() ? parsearPesos(texto) : 0
  const enElTurno = activos.filter((e) => elegidos.includes(e.id))
  // Con una sola persona no se pregunta; si la que se había elegido dejó de estar, tampoco vale.
  const abre = enElTurno.length === 1 ? enElTurno[0] : (enElTurno.find((e) => e.id === quienAbre) ?? null)
  const faltaQuien = enElTurno.length > 1 && !abre

  const abrirComo = async (abiertaPor: string | null) => {
    if (monto === null) return
    await abrirCaja(monto, elegidos, abiertaPor)
    alAbrir?.()
  }

  const abrir = (evento: FormEvent) => {
    evento.preventDefault()
    if (monto === null || faltaQuien) return
    if (abre?.pin_hash) setPidiendoPin(true)
    else void abrirComo(abre?.id ?? null)
  }

  const textoBoton = faltaQuien ? 'Elegí quién abre' : enElTurno.length ? `Abrir turno con ${unirConY(enElTurno.map((e) => e.nombre))}` : 'Abrir turno'

  return (
    <form onSubmit={abrir} className={integrado ? 'flex flex-col gap-6' : 'flex flex-col gap-7 px-4 py-6 md:px-14 md:py-10'}>
      {!integrado && (
        <div className="flex flex-col gap-1.5">
          <span className={`${rotulo} text-damasco`}>Caja cerrada</span>
          <h1 className="font-display text-6xl leading-none md:text-[72px]">Abrir turno</h1>
          <p className="text-[15px] text-tenue">Contá el efectivo del cajón y marcá quiénes trabajan.</p>
        </div>
      )}

      <div className={integrado ? 'flex flex-col gap-6' : 'grid gap-12 lg:grid-cols-[340px_minmax(0,1fr)]'}>
        <div className="flex flex-col gap-3">
          <label htmlFor="efectivo-inicial" className={`${rotulo} text-tenue`}>
            Efectivo inicial
          </label>
          <div className="flex items-baseline gap-2">
            <span className="font-display text-4xl text-tenue">$</span>
            <input
              id="efectivo-inicial"
              value={conMiles(texto)}
              onChange={(e) => setTexto(sinMiles(texto, e.target.value))}
              inputMode="decimal"
              placeholder="0"
              autoFocus={!integrado}
              aria-invalid={monto === null}
              className="w-full min-w-0 border-b-2 border-linea bg-transparent pb-1 font-display text-[56px] leading-none tracking-tight outline-none placeholder:text-apagado focus:border-acento"
            />
          </div>
          {monto === null && <p className="text-sm font-semibold text-error">Monto inválido</p>}
          {sugerido !== null && sugerido > 0 && (
            <button
              type="button"
              onClick={() => setTexto(centavosATexto(sugerido))}
              className={`self-start text-left text-sm transition ${claseOpcion(monto === sugerido)}`}
            >
              Sugerido: {formatearPesosCorto(sugerido)}, lo que se contó al cerrar
            </button>
          )}
          {!integrado && (
            <div className="hidden pt-1.5 md:block">
              <TecladoMonto valor={texto} alCambiar={setTexto} />
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <p className={`${rotulo} text-tenue`}>¿Quién trabaja?</p>
          {activos.length === 0 ? (
            <p className="text-sm text-tenue">Para anotar quién trabaja y sus horas, cargá los empleados en Admin.</p>
          ) : (
            <ElegirEmpleados empleados={activos} elegidos={elegidos} alCambiar={setElegidos} compacto={integrado} />
          )}

          {enElTurno.length > 1 && (
            <div className="flex animate-sube flex-col gap-2.5 pt-2.5">
              <p className={`${rotulo} text-tenue`}>¿Quién abre?</p>
              <div role="group" aria-label="Quién abre" className="flex flex-wrap gap-x-5">
                {enElTurno.map((empleado) => (
                  <button
                    key={empleado.id}
                    type="button"
                    onClick={() => setQuienAbre(empleado.id)}
                    aria-pressed={abre?.id === empleado.id}
                    className={claseSegmento(abre?.id === empleado.id)}
                  >
                    {empleado.nombre}
                  </button>
                ))}
              </div>
              <p className="text-xs text-apagado">Si tiene PIN, se lo pide al abrir. Queda como quien atiende en esta tablet.</p>
            </div>
          )}

          <button type="submit" disabled={monto === null || faltaQuien} className={`${botonPrimario} mt-3 h-14 text-[17px] font-bold`}>
            {textoBoton}
          </button>
        </div>
      </div>

      {pidiendoPin && abre && (
        <ElegirQuienAtiende
          candidatos={[abre]}
          titulo="¿Quién abre?"
          detalle="Queda atendiendo la caja. Las ventas van a su nombre."
          alElegir={(id) => void abrirComo(id)}
          alCerrar={() => setPidiendoPin(false)}
        />
      )}
    </form>
  )
}
