import { useState } from 'react'
import { useAhora } from '../../hooks/useAhora'
import { elegirQuienAtiende, useAtiende } from '../../lib/atiende'
import { useCajaAbierta } from '../../lib/cajas'
import { useEmpleados } from '../../lib/empleados'
import { formatearDuracion, formatearHora, minutosEntre } from '../../lib/fechas'
import type { Caja, Empleado } from '../../lib/modelos'
import { Avatar } from '../Avatar'
import { ElegirQuienAtiende } from './ElegirQuienAtiende'

// Para el riel: quién atiende y desde cuándo. Tocar el nombre cambia quién atiende.
export function TurnoEnRiel() {
  const caja = useCajaAbierta()
  const ahora = useAhora()
  const { atiende, nombre, cambiar, modal } = useCambiarQuienAtiende(caja ?? undefined)

  if (caja === undefined) return null
  if (caja === null) return <p className="text-xs text-tenue">Caja cerrada</p>

  const conAlguien = !!atiende && atiende.presentes.length > 0
  return (
    <>
      <button
        onClick={cambiar ?? undefined}
        disabled={!cambiar}
        title={cambiar ? 'Cambiar quién atiende' : undefined}
        className="flex w-full flex-col items-center gap-1.5 rounded-xl py-1.5 enabled:hover:bg-elevado"
      >
        {atiende?.empleadoId && nombre ? (
          <Avatar id={atiende.empleadoId} nombre={nombre} />
        ) : (
          <span className="h-9 w-9 shrink-0 rounded-full border border-dashed border-linea" aria-hidden="true" />
        )}
        <span className="w-full truncate text-[13px] font-semibold">{conAlguien ? (nombre ?? 'Elegir') : 'Turno'}</span>
        <span className="font-mono text-[11px] text-tenue">
          {formatearHora(caja.abierta_en)} · {formatearDuracion(minutosEntre(caja.abierta_en, ahora))}
        </span>
      </button>
      {modal}
    </>
  )
}

// Celular: en el encabezado, solo el nombre; tocarlo cambia quién atiende.
export function AtiendeCompacto() {
  const caja = useCajaAbierta()
  const { atiende, nombre, cambiar, modal } = useCambiarQuienAtiende(caja ?? undefined)
  if (!atiende || atiende.presentes.length === 0) return null

  return (
    <>
      {/* El padding agranda la zona para el dedo; el margen negativo evita que crezca el encabezado. */}
      <button onClick={cambiar ?? undefined} disabled={!cambiar} className="-my-3 min-w-0 truncate py-3 text-sm">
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
