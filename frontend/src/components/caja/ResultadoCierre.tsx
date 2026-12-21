import { useEmpleados } from '../../lib/empleados'
import { formatearPesosCorto } from '../../lib/dinero'
import { formatearDia, formatearDuracion, formatearHora, minutosEntre } from '../../lib/fechas'
import type { Caja, Presencia, ResumenCaja } from '../../lib/modelos'
import { minutosEnTurno } from '../../lib/turnos'
import { accionChica, letraQueEntra } from '../../lib/estilos'
import { Avatar } from '../Avatar'
import { AbrirCaja } from '../venta/AbrirCaja'
import { Diferencia } from './Diferencia'

interface Props {
  caja: Caja
  resumen: ResumenCaja
  presencias: Presencia[]
  alTerminar: () => void
}

// El arqueo y las horas del turno que se cerró, y al lado la opción de abrir el siguiente.
export function ResultadoCierre({ caja, resumen, presencias, alTerminar }: Props) {
  const empleados = useEmpleados()
  const cerrada = new Date(caja.cerrada_en!)

  return (
    <section className="mx-auto grid max-w-5xl gap-10 p-4 md:p-8 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="animate-sube space-y-6">
        <div>
          <span className="font-mono text-[11px] font-medium tracking-[0.08em] text-ok uppercase">Turno cerrado</span>
          <h1 className="mt-2 font-display text-5xl leading-none md:text-[64px]">Así quedó la caja</h1>
          <p className="mt-2 font-mono text-sm text-tenue">
            {formatearDia(caja.abierta_en)} · {formatearHora(caja.abierta_en)} → {formatearHora(caja.cerrada_en!)} · {formatearDuracion(minutosEntre(caja.abierta_en, cerrada))}
          </p>
        </div>

        <div className="papel @container -rotate-1 px-6 pt-5 pb-7 font-mono">
          <p className="text-[11px] tracking-[0.08em] text-tenue">CONTADO</p>
          <p style={letraQueEntra(formatearPesosCorto(caja.monto_contado!), 56, '100cqi')} className="font-display leading-none whitespace-nowrap">
            {formatearPesosCorto(caja.monto_contado!)}
          </p>
          <p className="mt-1 text-sm text-tenue">Tenía que haber {formatearPesosCorto(resumen.efectivo_esperado)}</p>
          <div className="mt-4 animate-pop">
            <Diferencia monto={caja.monto_contado! - resumen.efectivo_esperado} grande enPapel />
          </div>
          {caja.nota && <p className="mt-4 font-sans break-words text-tenue italic">“{caja.nota}”</p>}
        </div>

        {presencias.length > 0 && (
          <div>
            <p className="pb-2 font-mono text-[11px] font-medium tracking-[0.08em] text-tenue uppercase">Horas del turno</p>
            <ul>
              {presencias.map((presencia) => {
                const empleado = empleados?.find((e) => e.id === presencia.empleado_id)
                return (
                  <li key={presencia.id} className="flex min-h-12 items-center gap-3 text-sm">
                    <Avatar id={presencia.empleado_id} nombre={empleado?.nombre ?? '—'} tamano={30} />
                    <span className="min-w-0 shrink truncate font-semibold">{empleado?.nombre ?? '—'}</span>
                    <span aria-hidden="true" className="puntos" />
                    <span className="font-mono text-xs text-tenue">
                      {formatearHora(presencia.entrada)} → {formatearHora(presencia.salida ?? caja.cerrada_en!)}
                    </span>
                    <span className="w-20 text-right font-mono">{formatearDuracion(minutosEnTurno(presencia, cerrada))}</span>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        <p className="text-sm text-tenue">
          Ventas del turno {formatearPesosCorto(resumen.total_ventas)} · {resumen.cantidad_ventas} {resumen.cantidad_ventas === 1 ? 'venta' : 'ventas'}. El historial queda en Admin.
        </p>
      </div>

      <div className="animate-sube space-y-4 self-start">
        <div>
          <h2 className="font-display text-[34px] leading-tight">¿Sigue otro turno?</h2>
          <p className="mt-1 text-sm text-tenue">Se abre ya, con la plata que se acaba de contar.</p>
        </div>
        <AbrirCaja integrado montoSugerido={caja.monto_contado} alAbrir={alTerminar} />
        <button onClick={alTerminar} className={`${accionChica} w-full justify-center`}>
          No, terminar el día
        </button>
      </div>
    </section>
  )
}
