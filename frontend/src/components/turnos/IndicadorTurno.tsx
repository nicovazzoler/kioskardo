import { useState } from 'react'
import { useAhora } from '../../hooks/useAhora'
import { elegirQuienAtiende, useAtiende } from '../../lib/atiende'
import { useCajaAbierta } from '../../lib/cajas'
import { useEmpleados } from '../../lib/empleados'
import { formatearDuracion, formatearHora, minutosEntre } from '../../lib/fechas'
import type { Caja, Empleado } from '../../lib/modelos'
import { unirConY } from '../../lib/texto'
import { Avatar } from '../Avatar'
import { ElegirQuienAtiende } from './ElegirQuienAtiende'

// Para la barra lateral: quién atiende, quiénes más están y desde cuándo está abierto el turno.
export function IndicadorTurno() {
  const caja = useCajaAbierta()
  const ahora = useAhora()
  const { atiende, nombre, otros, cambiar, modal } = useCambiarQuienAtiende(caja ?? undefined)

  if (caja === undefined) return null
  if (caja === null) {
    return (
      <div className="rounded-2xl bg-tarjeta px-3 py-2.5">
        <p className="text-sm font-semibold">Caja cerrada</p>
        <p className="text-xs text-tenue">Sin turno abierto</p>
      </div>
    )
  }

  const desde = `desde ${formatearHora(caja.abierta_en)} · ${formatearDuracion(minutosEntre(caja.abierta_en, ahora))}`
  const conAlguien = !!atiende && atiende.presentes.length > 0
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-tarjeta p-2.5">
      <div className="flex items-center gap-2.5">
        {atiende?.empleadoId && nombre ? (
          <Avatar id={atiende.empleadoId} nombre={nombre} />
        ) : (
          <span className="h-9 w-9 shrink-0 rounded-full border border-dashed border-borde" aria-hidden="true" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{conAlguien ? (nombre ?? '¿Quién atiende?') : 'Turno abierto'}</p>
          <p className="truncate text-xs text-tenue">{desde}</p>
        </div>
      </div>
      {otros.length > 0 && <p className="text-xs text-tenue">Con {unirConY(otros)}</p>}
      {cambiar && (
        <button onClick={cambiar} className="h-8 rounded-full bg-elevado text-xs font-semibold text-acento hover:text-tinta">
          {atiende?.empleadoId ? 'Cambiar quién atiende' : 'Elegir quién atiende'}
        </button>
      )}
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
        <span className={atiende.empleadoId ? 'font-semibold' : 'text-acento'}>{atiende.empleadoId ? nombre : 'elegir'}</span>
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
