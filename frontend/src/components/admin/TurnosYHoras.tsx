import { useEffect, useState } from 'react'
import { useAhora } from '../../hooks/useAhora'
import { pedirApi } from '../../lib/api'
import { formatearPesosCorto } from '../../lib/dinero'
import { useEmpleados } from '../../lib/empleados'
import { claseSegmento, letraQueEntra, rotulo } from '../../lib/estilos'
import { formatearDia, formatearDuracion, formatearHora, minutosEntre, periodos, type Periodo } from '../../lib/fechas'
import type { CajaConResumen } from '../../lib/modelos'
import { colorDePersona } from '../../lib/personas'
import { horasPorEmpleado } from '../../lib/turnos'
import { Avatar } from '../Avatar'
import { Diferencia } from '../caja/Diferencia'

type Resultado = { clave: Periodo['clave'] } & ({ cajas: CajaConResumen[] } | { error: true })

// Los turnos viejos no se guardan en el dispositivo: se piden al servidor y requieren conexión.
export function TurnosYHoras() {
  const [opciones] = useState(() => periodos())
  const [periodo, setPeriodo] = useState(opciones[0])
  const [resultado, setResultado] = useState<Resultado | null>(null)
  const empleados = useEmpleados()
  const ahora = useAhora()

  useEffect(() => {
    let vigente = true
    const consulta = new URLSearchParams({ desde: periodo.desde.toISOString(), hasta: periodo.hasta.toISOString(), limite: '500' })
    pedirApi<CajaConResumen[]>(`/cajas?${consulta}`)
      .then((cajas) => vigente && setResultado({ clave: periodo.clave, cajas }))
      .catch(() => vigente && setResultado({ clave: periodo.clave, error: true }))
    return () => {
      vigente = false
    }
  }, [periodo])

  const nombre = (id: string) => empleados?.find((e) => e.id === id)?.nombre ?? '—'
  const actual = resultado?.clave === periodo.clave ? resultado : null

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h1 className="font-display text-[34px] leading-tight">Turnos y horas</h1>
          <p className="text-sm text-tenue">Cada uno suma desde que entra al turno hasta que se va o se cierra</p>
        </div>
        <div aria-label="Período" className="flex flex-wrap gap-x-5">
          {opciones.map((opcion) => (
            <button key={opcion.clave} onClick={() => setPeriodo(opcion)} aria-pressed={opcion.clave === periodo.clave} className={claseSegmento(opcion.clave === periodo.clave)}>
              {opcion.nombre}
            </button>
          ))}
        </div>
      </div>

      {actual === null ? (
        <p className="text-apagado">Cargando…</p>
      ) : 'error' in actual ? (
        <p className="text-tenue">Se necesita conexión para ver el historial de turnos.</p>
      ) : actual.cajas.length === 0 ? (
        <p className="text-tenue">No hubo turnos en este período.</p>
      ) : (
        <>
          <HorasPorEmpleado cajas={actual.cajas} ahora={ahora} nombre={nombre} />
          <ListaTurnos cajas={actual.cajas} ahora={ahora} nombre={nombre} />
          <p className="text-xs text-apagado">Horas en hora de Argentina. Se pueden bajar en Excel desde Datos del negocio.</p>
        </>
      )}
    </div>
  )
}

interface PropsTabla {
  cajas: CajaConResumen[]
  ahora: Date
  nombre: (empleadoId: string) => string
}

function HorasPorEmpleado({ cajas, ahora, nombre }: PropsTabla) {
  const horas = [...horasPorEmpleado(cajas.flatMap((c) => c.presencias), ahora)].sort((a, b) => b[1].minutos - a[1].minutos)
  if (horas.length === 0) return <p className="text-sm text-tenue">En este período no se anotó a nadie en los turnos.</p>
  const maximo = horas[0][1].minutos || 1

  return (
    <ul className="flex flex-col gap-2.5">
      {horas.map(([empleadoId, { minutos, turnos }]) => (
        <li key={empleadoId} className="grid grid-cols-[minmax(0,140px)_minmax(0,1fr)_auto] items-center gap-3 text-sm md:grid-cols-[minmax(0,160px)_minmax(0,1fr)_90px_70px]">
          <span className="flex min-w-0 items-center gap-2.5">
            <Avatar id={empleadoId} nombre={nombre(empleadoId)} tamano={30} />
            <span className="truncate font-semibold">{nombre(empleadoId)}</span>
          </span>
          <span className="h-1.5 overflow-hidden rounded-full bg-elevado">
            <span className={`block h-full rounded-full ${colorDePersona(empleadoId)}`} style={{ width: `${Math.round((minutos / maximo) * 100)}%` }} />
          </span>
          <span className="text-right font-mono">{formatearDuracion(minutos)}</span>
          <span className="hidden text-right text-xs text-apagado md:block">
            {turnos} {turnos === 1 ? 'turno' : 'turnos'}
          </span>
        </li>
      ))}
    </ul>
  )
}

function ListaTurnos({ cajas, ahora, nombre }: PropsTabla) {
  return (
    <div className="flex flex-col gap-2">
      <p className={`${rotulo} text-tenue`}>Últimos turnos</p>
      <ul className="flex flex-col gap-1">
        {cajas.map((caja, indice) => {
          const minutos = minutosEntre(caja.abierta_en, caja.cerrada_en ? new Date(caja.cerrada_en) : ahora)
          const quienes = [...new Set(caja.presencias.map((p) => p.empleado_id))]
          return (
            <li
              key={caja.id}
              className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 -mx-2 rounded-lg px-2 py-2.5 text-sm hover:bg-elevado md:grid-cols-[90px_130px_80px_minmax(0,1fr)_130px_130px] ${indice < 20 ? 'animate-sube' : ''}`}
              style={indice < 20 ? { animationDelay: `${indice * 25}ms` } : undefined}
            >
              <span className="font-semibold">{formatearDia(caja.abierta_en)}</span>
              <span className="text-right font-mono text-xs text-tenue md:text-left">
                {formatearHora(caja.abierta_en)} → {caja.cerrada_en ? formatearHora(caja.cerrada_en) : <span className="font-display text-base text-acento italic">abierto</span>}
              </span>
              <span className="text-tenue md:font-semibold md:text-tinta">{formatearDuracion(minutos)}</span>
              <span className="flex justify-end -space-x-1.5 md:justify-start">
                {quienes.length === 0 ? (
                  <span className="text-apagado">—</span>
                ) : (
                  quienes.map((id) => (
                    <span key={id} title={nombre(id)} className="rounded-full ring-2 ring-fondo">
                      <Avatar id={id} nombre={nombre(id)} tamano={26} />
                    </span>
                  ))
                )}
              </span>
              <span style={letraQueEntra(formatearPesosCorto(caja.resumen.total_ventas), 14, '130px', 0.6)} className="font-mono whitespace-nowrap md:text-right">
                {formatearPesosCorto(caja.resumen.total_ventas)}
              </span>
              <span className="text-right">
                {caja.monto_contado === null ? <span className="text-apagado">—</span> : <Diferencia monto={caja.monto_contado - caja.resumen.efectivo_esperado} />}
                {caja.cerrada_por && <span className="block text-xs text-tenue">cerró {nombre(caja.cerrada_por)}</span>}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
