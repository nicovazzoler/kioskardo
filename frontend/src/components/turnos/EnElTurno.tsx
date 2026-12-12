import { useState } from 'react'
import { useEmpleados } from '../../lib/empleados'
import { formatearHora } from '../../lib/fechas'
import { marcarSalida, sumarAlTurno, usePresencias } from '../../lib/turnos'
import { Avatar } from '../Avatar'

// Quiénes están en el turno abierto. "Se va" y "Sumar a alguien" anotan la hora en ese momento.
export function EnElTurno({ cajaId }: { cajaId: string }) {
  const presencias = usePresencias(cajaId)
  const empleados = useEmpleados()
  const [sumando, setSumando] = useState(false)

  if (!presencias || !empleados || empleados.length === 0) return null
  const nombreDe = (id: string) => empleados.find((e) => e.id === id)?.nombre ?? '—'
  const presentes = new Set(presencias.filter((p) => p.salida === null).map((p) => p.empleado_id))
  const paraSumar = empleados.filter((e) => e.activo && !presentes.has(e.id))

  return (
    <section aria-label="En el turno" className="flex flex-wrap items-center gap-2">
      {presencias.length === 0 && <p className="text-sm text-tenue">No se anotó a nadie en el turno.</p>}
      {presencias.map((presencia) => {
        const nombre = nombreDe(presencia.empleado_id)
        return (
          <span key={presencia.id} className={`flex h-11 items-center gap-2 rounded-full bg-tarjeta pr-1.5 pl-1.5 ${presencia.salida ? 'opacity-50' : ''}`}>
            <Avatar id={presencia.empleado_id} nombre={nombre} tamano={32} />
            <span className="flex flex-col pr-1.5 leading-tight">
              <span className="text-sm font-semibold">{nombre}</span>
              <span className="text-[11px] text-tenue">
                {presencia.salida ? `${formatearHora(presencia.entrada)} → ${formatearHora(presencia.salida)}` : `desde ${formatearHora(presencia.entrada)}`}
              </span>
            </span>
            {!presencia.salida && (
              <button
                onClick={() => confirm(`¿${nombre} se va del turno? Se anota su salida ahora.`) && void marcarSalida(presencia)}
                className="h-8 rounded-full bg-elevado px-3 text-xs font-semibold text-tinta-suave hover:text-tinta"
              >
                Se va
              </button>
            )}
          </span>
        )
      })}
      {paraSumar.length > 0 &&
        (sumando ? (
          <span className="flex animate-sube flex-wrap items-center gap-2">
            <span className="text-sm text-tenue">¿Quién entra?</span>
            {paraSumar.map((empleado) => (
              <button
                key={empleado.id}
                onClick={() => {
                  void sumarAlTurno(cajaId, empleado.id)
                  setSumando(false)
                }}
                className="h-11 rounded-full bg-elevado px-4 text-sm font-semibold hover:bg-borde"
              >
                {empleado.nombre}
              </button>
            ))}
            <button onClick={() => setSumando(false)} className="h-11 px-2 text-sm text-tenue hover:text-tinta">
              Cancelar
            </button>
          </span>
        ) : (
          <button onClick={() => setSumando(true)} className="h-11 rounded-full border border-dashed border-borde px-4 text-sm font-semibold text-acento hover:border-acento">
            + Sumar a alguien
          </button>
        ))}
    </section>
  )
}
