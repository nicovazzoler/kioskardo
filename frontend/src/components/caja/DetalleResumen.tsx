import { formatearPesosCorto } from '../../lib/dinero'
import { MEDIOS_PAGO } from '../../lib/mediosPago'
import type { ResumenCaja } from '../../lib/modelos'

interface Props {
  montoInicial: number
  resumen: ResumenCaja
}

// Cuánto efectivo debería haber en el cajón y cuánto se vendió por cada medio.
export function DetalleResumen({ montoInicial, resumen }: Props) {
  // Redondeado a pesos enteros: los centavos del promedio no le dicen nada a nadie.
  const promedio = resumen.cantidad_ventas ? Math.round(resumen.total_ventas / resumen.cantidad_ventas / 100) * 100 : 0
  const partes = [
    `Apertura ${formatearPesosCorto(montoInicial)}`,
    `+ ventas en efectivo ${formatearPesosCorto(resumen.por_medio.efectivo)}`,
    resumen.ingresos > 0 && `+ ingresos ${formatearPesosCorto(resumen.ingresos)}`,
    resumen.egresos > 0 && `− egresos ${formatearPesosCorto(resumen.egresos)}`,
  ].filter(Boolean)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div>
          <p className="text-xs text-tenue">Efectivo que tiene que haber</p>
          <p className="text-[52px] leading-none font-extrabold tracking-tight">{formatearPesosCorto(resumen.efectivo_esperado)}</p>
        </div>
        <p className="pb-1 text-[13px] leading-relaxed text-tenue md:text-right">{partes.join(' · ')}</p>
      </div>

      <div>
        <p className="flex flex-wrap justify-between gap-x-3 pb-2 text-xs text-tenue">
          <span>
            Ventas: <b className="text-tinta">{formatearPesosCorto(resumen.total_ventas)}</b>
            {resumen.descuentos > 0 && ` · descontado en promos ${formatearPesosCorto(resumen.descuentos)}`}
          </span>
          <span>
            {resumen.cantidad_ventas} {resumen.cantidad_ventas === 1 ? 'venta' : 'ventas'}
            {resumen.cantidad_ventas > 0 && ` · ticket promedio ${formatearPesosCorto(promedio)}`}
          </span>
        </p>
        <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-5">
          {MEDIOS_PAGO.map((m, indice) => {
            const monto = resumen.por_medio[m.valor]
            const parte = resumen.total_ventas ? Math.round((monto / resumen.total_ventas) * 100) : 0
            return (
              <li
                key={m.valor}
                style={{ animationDelay: `${indice * 40}ms` }}
                className={`flex animate-sube flex-col gap-1 rounded-[14px] p-3.5 ${monto ? m.suave : 'bg-tarjeta'}`}
              >
                <span className={`flex items-center gap-1.5 text-xs font-semibold ${monto ? m.texto : 'text-apagado'}`}>
                  <span className={`h-[7px] w-[7px] rounded-full ${m.color}`} />
                  {m.nombre}
                </span>
                <span className={`text-2xl font-extrabold tracking-tight ${monto ? '' : 'text-apagado'}`}>{formatearPesosCorto(monto)}</span>
                <span className="text-xs text-tenue">{monto ? `${parte}% del total` : 'Sin ventas'}</span>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
