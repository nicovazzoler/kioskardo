import { useState } from 'react'
import { useConCodigo } from '../../hooks/useConCodigo'
import { formatearCantidad } from '../../lib/cantidad'
import { formatearPesos, formatearPesosCorto } from '../../lib/dinero'
import { formatearHora } from '../../lib/fechas'
import { accionChica } from '../../lib/estilos'
import { nombreMedio } from '../../lib/mediosPago'
import type { Venta } from '../../lib/modelos'
import { anularVenta } from '../../lib/ventas'
import { IconoRecibo } from '../Iconos'
import { ModalTicket } from '../ticket/ModalTicket'

interface Props {
  ventas: Venta[]
  nombreDe: (empleadoId: string | null) => string | null
}

export function ListaVentas({ ventas, nombreDe }: Props) {
  const [ticket, setTicket] = useState<Venta | null>(null)
  const { conCodigo, modalCodigo } = useConCodigo()

  if (ventas.length === 0) return <p className="py-6 text-tenue">Todavía no hay ventas en esta caja.</p>

  return (
    <>
      <ul className="flex flex-col gap-0.5">
        {ventas.map((venta) => {
          const nombre = nombreDe(venta.empleado_id)
          return (
            <li key={venta.id}>
              <details className="group rounded-xl open:bg-tarjeta/60">
                <summary className="flex min-h-11 cursor-pointer list-none items-baseline gap-3 rounded-xl px-2 py-2 hover:bg-tarjeta">
                  <span className="shrink-0 font-mono text-xs text-tenue">{formatearHora(venta.creado_en)}</span>
                  <span className={`min-w-0 truncate ${venta.anulada ? 'text-apagado line-through' : ''}`}>{venta.items.map((i) => i.nombre).join(', ')}</span>
                  {venta.anulada ? (
                    <span className="shrink-0 font-display text-lg text-acento italic">anulada</span>
                  ) : (
                    <span className="hidden shrink-0 font-mono text-[11px] text-tenue uppercase sm:inline">{venta.pagos.map((p) => nombreMedio(p.medio)).join(' + ')}</span>
                  )}
                  {venta.empleado_id && nombre && <span className="hidden shrink-0 text-xs text-tenue md:inline">{nombre}</span>}
                  <span aria-hidden="true" className="puntos" />
                  <span className={`shrink-0 font-mono text-sm ${venta.anulada ? 'text-apagado line-through' : ''}`}>{formatearPesosCorto(venta.total)}</span>
                  <span className="shrink-0 text-apagado transition-transform group-open:rotate-90">›</span>
                </summary>
                <div className="space-y-3 px-4 pt-1 pb-3 text-sm">
                  <table className="w-full">
                    <tbody>
                      {venta.items.map((item) => (
                        <tr key={item.id}>
                          <td className="py-0.5 align-top text-tenue">{Number.isInteger(item.cantidad) ? `${item.cantidad}×` : formatearCantidad(item.cantidad, 'kg')}</td>
                          <td className="w-full px-2 align-top wrap-anywhere">{item.nombre}</td>
                          <td className="text-right align-top whitespace-nowrap">{formatearPesos(item.subtotal)}</td>
                        </tr>
                      ))}
                      {venta.descuentos.map((descuento) => (
                        <tr key={descuento.id} className="text-acento">
                          <td className="py-0.5">Promo</td>
                          <td className="w-full px-2 align-top wrap-anywhere">{descuento.nombre}</td>
                          <td className="text-right align-top whitespace-nowrap">−{formatearPesos(descuento.monto)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="text-tenue">
                    {venta.pagos.map((p) => `${nombreMedio(p.medio)} ${formatearPesos(p.monto)}`).join(' + ')}
                    {venta.empleado_id && ` · Atendió ${nombre ?? '—'}`}
                  </p>
                  <div className="flex flex-wrap gap-x-6">
                    <button onClick={() => setTicket(venta)} className={accionChica}>
                      <IconoRecibo tamano={16} />
                      Ticket
                    </button>
                    {!venta.anulada && (
                      <button
                        onClick={() =>
                          conCodigo({
                            titulo: 'Anular venta',
                            detalle: `La venta de ${formatearPesosCorto(venta.total)} deja de contar y el stock vuelve al inventario.`,
                            accion: () => void anularVenta(venta),
                          })
                        }
                        className="min-h-11 font-semibold text-error hover:underline"
                      >
                        Anular venta
                      </button>
                    )}
                  </div>
                </div>
              </details>
            </li>
          )
        })}
      </ul>
      {ticket && <ModalTicket venta={ticket} alCerrar={() => setTicket(null)} />}
      {modalCodigo}
    </>
  )
}
