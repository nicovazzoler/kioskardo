import { useState } from 'react'
import { useAhora } from '../../hooks/useAhora'
import { elegirQuienAtiende, useAtiende } from '../../lib/atiende'
import { useCajaAbierta } from '../../lib/cajas'
import { useEmpleados } from '../../lib/empleados'
import { rotulo } from '../../lib/estilos'
import { formatearDuracion, formatearHora, minutosEntre } from '../../lib/fechas'
import type { Caja, Empleado } from '../../lib/modelos'
import { unirConY } from '../../lib/texto'
import { ElegirQuienAtiende } from './ElegirQuienAtiende'

// Para la barra lateral: quién atiende, quiénes más están y desde cuándo está abierto el turno.
export function IndicadorTurno() {
  const caja = useCajaAbierta()
  const ahora = useAhora()
  const { atiende, nombre, otros, cambiar, modal } = useCambiarQuienAtiende(caja ?? undefined)

  if (caja === undefined) return null
  if (caja === null) {
    return (
      <div className="flex flex-col gap-0.5 border-t border-linea pt-3 pb-1">
        <span className={`${rotulo} text-apagado`}>Turno</span>
        <span className="text-sm text-tenue">Sin turno abierto</span>
      </div>
    )
  }

  const desde = `desde ${formatearHora(caja.abierta_en)} · ${formatearDuracion(minutosEntre(caja.abierta_en, ahora))}`
  return (
    <div className="flex flex-col gap-0.5 border-t border-linea pt-3 pb-1">
      <span className={`${rotulo} text-apagado`}>{atiende?.presentes.length ? 'Atiende' : 'Turno'}</span>
      {atiende && atiende.presentes.length > 0 && (
        <span className="flex items-baseline justify-between gap-2">
          <span className={atiende.empleadoId ? 'font-semibold text-tinta' : 'text-sm text-ambar'}>{atiende.empleadoId ? nombre : 'Sin elegir'}</span>
          {cambiar && (
            <button onClick={cambiar} className="text-sm font-semibold text-ambar hover:text-tinta">
              {atiende.empleadoId ? 'Cambiar' : 'Elegir'}
            </button>
          )}
        </span>
      )}
      {otros.length > 0 && <span className="text-xs text-tenue">Con {unirConY(otros)}</span>}
      <span className="text-xs text-tenue">{desde}</span>
      {modal}
    </div>
  )
}

// Celular: en el encabezado, solo el nombre; tocarlo cambia quién atiende.
export function AtiendeCompacto() {
  const caja = useCajaAbierta()
  const { atiende, nombre, cambiar, modal } = useCambiarQuienAtiende(caja ?? undefined)
  if (!atiende || atiende.presentes.length === 0) return null

  return (
    <>
      <button onClick={cambiar ?? undefined} disabled={!cambiar} className="min-w-0 truncate text-sm">
        <span className="text-tenue">Atiende </span>
        <span className={atiende.empleadoId ? 'font-semibold' : 'text-ambar'}>{atiende.empleadoId ? nombre : 'elegir'}</span>
      </button>
      {modal}
    </>
  )
}

function useCambiarQuienAtiende(caja: Caja | undefined) {
  const atiende = useAtiende(caja?.id)
  const empleados = useEmpleados()
  const [eligiendo, setEligiendo] = useState(false)
  const nombreDe = (id: string) => empleados?.find((e) => e.id === id)?.nombre ?? '—'
  const candidatos = (atiende?.presentes ?? []).map((id) => empleados?.find((e) => e.id === id)).filter((e): e is Empleado => !!e)
  // Con una sola persona en el turno no hay a quién cambiar.
  const puedeCambiar = !!caja && candidatos.length > 1

  return {
    atiende,
    nombre: atiende?.empleadoId ? nombreDe(atiende.empleadoId) : null,
    otros: (atiende?.presentes ?? []).filter((id) => id !== atiende?.empleadoId).map(nombreDe),
    cambiar: puedeCambiar ? () => setEligiendo(true) : null,
    modal: eligiendo && caja && (
      <ElegirQuienAtiende
        candidatos={candidatos}
        actual={atiende?.empleadoId}
        alCerrar={() => setEligiendo(false)}
        alElegir={(id) => {
          elegirQuienAtiende(caja.id, id)
          setEligiendo(false)
        }}
      />
    ),
  }
}
