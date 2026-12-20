import { formatearPesosCorto } from '../../lib/dinero'
import { rotulo } from '../../lib/estilos'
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
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-x-12 gap-y-4">
        <Numero rotulo="Vendido" valor={formatearPesosCorto(resumen.total_ventas)} />
        <Numero rotulo="Efectivo en caja" valor={formatearPesosCorto(resumen.efectivo_esperado)} />
        <Numero rotulo="Ventas" valor={String(resumen.cantidad_ventas)} />
      </div>
      <p className="-mt-3 text-[13px] leading-relaxed text-tenue">
        {partes.join(' · ')}
        {resumen.cantidad_ventas > 0 && ` · ticket promedio ${formatearPesosCorto(promedio)}`}
        {resumen.descuentos > 0 && ` · descontado en promos ${formatearPesosCorto(resumen.descuentos)}`}
      </p>

      <div>
        <p className={`${rotulo} pb-1 text-tenue`}>Por medio de pago</p>
        <ul className="grid gap-x-10 sm:grid-cols-2">
          {MEDIOS_PAGO.map((m) => {
            const monto = resumen.por_medio[m.valor]
            const parte = resumen.total_ventas ? Math.round((monto / resumen.total_ventas) * 100) : 0
            return (
              <li key={m.valor} className={`flex min-h-9 items-baseline gap-2.5 ${monto ? '' : 'text-apagado'}`}>
                <span>{m.nombre}</span>
                {monto > 0 && <span className="font-mono text-[11px] text-tenue">{parte}%</span>}
                <span aria-hidden="true" className="puntos" />
                <span className="font-mono text-sm">{formatearPesosCorto(monto)}</span>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

function Numero({ rotulo: texto, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="min-w-0">
      <p className={`${rotulo} text-tenue`}>{texto}</p>
      <p className="font-display text-5xl leading-none break-all md:text-[58px]">{valor}</p>
    </div>
  )
}
