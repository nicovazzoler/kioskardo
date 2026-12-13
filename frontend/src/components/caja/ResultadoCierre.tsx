import { useEmpleados } from '../../lib/empleados'
import { formatearPesosCorto } from '../../lib/dinero'
import { formatearDia, formatearDuracion, formatearHora, minutosEntre } from '../../lib/fechas'
import type { Caja, Presencia, ResumenCaja } from '../../lib/modelos'
import { minutosEnTurno } from '../../lib/turnos'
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
    <section className="mx-auto grid max-w-5xl gap-6 p-4 md:p-8 lg:grid-cols-[minmax(0,1fr)_400px]">
      <div className="animate-sube space-y-6">
        <div>
          <span className="inline-flex h-7 items-center rounded-full bg-acento/12 px-3 text-xs font-bold text-acento">Turno cerrado</span>
          <h1 className="mt-3 text-[40px] leading-none font-extrabold tracking-tight">Así quedó la caja</h1>
          <p className="mt-2 font-mono text-sm text-tenue">
            {formatearDia(caja.abierta_en)} · {formatearHora(caja.abierta_en)} → {formatearHora(caja.cerrada_en!)} · {formatearDuracion(minutosEntre(caja.abierta_en, cerrada))}
          </p>
        </div>

        <div className="rounded-[22px] bg-tarjeta p-6">
          <p className="text-sm text-tenue">Contado</p>
          <p className="text-5xl font-extrabold tracking-tight">{formatearPesosCorto(caja.monto_contado!)}</p>
          <p className="mt-1 text-sm text-tenue">Tenía que haber {formatearPesosCorto(resumen.efectivo_esperado)}</p>
          <div className="mt-4 animate-pop">
            <Diferencia monto={caja.monto_contado! - resumen.efectivo_esperado} grande />
          </div>
          {caja.nota && <p className="mt-4 text-tenue italic">“{caja.nota}”</p>}
        </div>

        {presencias.length > 0 && (
          <div>
            <p className="pb-2 text-sm font-bold text-tenue">Horas del turno</p>
            <ul className="space-y-1.5">
              {presencias.map((presencia) => {
                const empleado = empleados?.find((e) => e.id === presencia.empleado_id)
                return (
                  <li key={presencia.id} className="flex min-h-12 items-center gap-3 rounded-xl bg-tarjeta px-3 text-sm">
                    <Avatar id={presencia.empleado_id} nombre={empleado?.nombre ?? '—'} tamano={30} />
                    <span className="min-w-0 flex-1 truncate font-semibold">{empleado?.nombre ?? '—'}</span>
                    <span className="font-mono text-xs text-tenue">
                      {formatearHora(presencia.entrada)} → {formatearHora(presencia.salida ?? caja.cerrada_en!)}
                    </span>
                    <span className="w-20 text-right font-extrabold">{formatearDuracion(minutosEnTurno(presencia, cerrada))}</span>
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

      <div className="animate-sube space-y-4 self-start rounded-[24px] bg-panel p-6">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight">¿Sigue otro turno?</h2>
          <p className="mt-1 text-sm text-tenue">Se abre ya, con la plata que se acaba de contar.</p>
        </div>
        <AbrirCaja integrado montoSugerido={caja.monto_contado} alAbrir={alTerminar} />
        <button onClick={alTerminar} className="h-11 w-full rounded-full text-sm font-semibold text-tenue hover:bg-elevado hover:text-tinta">
          No, terminar el día
        </button>
      </div>
    </section>
  )
}
