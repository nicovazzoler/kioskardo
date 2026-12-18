import { useState } from 'react'
import { useConCodigo } from '../../hooks/useConCodigo'
import { formatearCantidad } from '../../lib/cantidad'
import { formatearPesos, formatearPesosCorto } from '../../lib/dinero'
import { formatearHora } from '../../lib/fechas'
import { datosMedio, nombreMedio } from '../../lib/mediosPago'
import type { Venta } from '../../lib/modelos'
import { anularVenta } from '../../lib/ventas'
import { Avatar } from '../Avatar'
import { IconoRecibo } from '../Iconos'
import { ModalTicket } from '../ticket/ModalTicket'

interface Props {
  ventas: Venta[]
  nombreDe: (empleadoId: string | null) => string | null
}

export function ListaVentas({ ventas, nombreDe }: Props) {
  const [ticket, setTicket] = useState<Venta | null>(null)
  const { conCodigo, modalCodigo } = useConCodigo()

  if (ventas.length === 0) return <p className="rounded-xl bg-tarjeta py-8 text-center text-tenue">Todavía no hay ventas en esta caja.</p>

  return (
    <>
      <ul className="flex flex-col gap-0.5">
        {ventas.map((venta) => {
          const nombre = nombreDe(venta.empleado_id)
          const unidades = venta.items.length
          return (
            <li key={venta.id}>
              <details className="group rounded-xl open:bg-tarjeta">
                <summary className="flex cursor-pointer list-none items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-tarjeta">
                  <span className="w-11 shrink-0 font-mono text-xs text-apagado">{formatearHora(venta.creado_en)}</span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className={`truncate text-sm font-semibold ${venta.anulada ? 'text-apagado line-through' : ''}`}>{venta.items.map((i) => i.nombre).join(', ')}</span>
                    <span className="text-xs text-apagado">
                      {unidades} {unidades === 1 ? 'producto' : 'productos'}
                    </span>
                  </span>
                  {venta.empleado_id && nombre && (
                    <span className="hidden sm:block" title={`Atendió ${nombre}`}>
                      <Avatar id={venta.empleado_id} nombre={nombre} tamano={26} />
                    </span>
                  )}
                  {venta.anulada ? (
                    <span className="rounded-full bg-error/15 px-2.5 py-0.5 text-[11px] font-bold text-error">Anulada</span>
                  ) : (
                    <span className="hidden gap-1.5 sm:flex">
                      {venta.pagos.map((p) => (
                        <span key={p.id} className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${datosMedio(p.medio).suave} ${datosMedio(p.medio).texto}`}>
                          {nombreMedio(p.medio)}
                        </span>
                      ))}
                    </span>
                  )}
                  <span className={`w-24 text-right font-bold ${venta.anulada ? 'text-apagado line-through' : ''}`}>{formatearPesosCorto(venta.total)}</span>
                  <span className="text-apagado transition-transform group-open:rotate-90">›</span>
                </summary>
                <div className="space-y-3 px-4 pt-1 pb-3 text-sm">
                  <table className="w-full">
                    <tbody>
                      {venta.items.map((item) => (
                        <tr key={item.id}>
                          <td className="py-0.5 text-tenue">{Number.isInteger(item.cantidad) ? `${item.cantidad}×` : formatearCantidad(item.cantidad, 'kg')}</td>
                          <td className="w-full px-2">{item.nombre}</td>
                          <td className="text-right">{formatearPesos(item.subtotal)}</td>
                        </tr>
                      ))}
                      {venta.descuentos.map((descuento) => (
                        <tr key={descuento.id} className="text-acento">
                          <td className="py-0.5">Promo</td>
                          <td className="w-full px-2">{descuento.nombre}</td>
                          <td className="text-right whitespace-nowrap">−{formatearPesos(descuento.monto)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="text-tenue">
                    {venta.pagos.map((p) => `${nombreMedio(p.medio)} ${formatearPesos(p.monto)}`).join(' + ')}
                    {venta.empleado_id && ` · Atendió ${nombre ?? '—'}`}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => setTicket(venta)} className="flex h-9 items-center gap-1.5 rounded-full bg-elevado px-3.5 font-semibold hover:bg-borde">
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
                        className="h-9 rounded-full px-3.5 font-semibold text-error hover:bg-error/10"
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
