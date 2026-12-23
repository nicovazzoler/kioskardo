import type { Carrito, ItemCarrito } from '../../hooks/useCarrito'
import { formatearPesosCorto } from '../../lib/dinero'
import { accionChica, letraQueEntra } from '../../lib/estilos'
import { formatearHora } from '../../lib/fechas'
import { useKiosko } from '../../lib/kiosko'
import { describirLinea } from '../../lib/lineaVenta'
import { MEDIOS_PAGO } from '../../lib/mediosPago'
import type { MedioPago, Producto, Venta } from '../../lib/modelos'
import { IconoRecibo } from '../Iconos'
import { VueltoOpcional } from './VueltoOpcional'

interface Props {
  carrito: Carrito
  productoDe: (id: string | null) => Producto | undefined
  medio: MedioPago
  alCambiarMedio: (medio: MedioPago) => void
  recibido: number | null
  alCambiarRecibido: (recibido: number | null) => void
  ultimaVenta: { venta: Venta; vuelto: number } | null
  alVerTicket: (venta: Venta) => void
  alVarios: () => void
  alDosMedios: () => void
  alCobrar: () => void
  // En la hoja del celular el papel crece con los renglones y el que scrollea es el modal.
  enHoja?: boolean
}

// El ticket de papel que se va armando, con el sello de Cobrar apoyado abajo.
export function PanelVenta(props: Props) {
  const { carrito, medio, recibido, ultimaVenta } = props
  const kiosko = useKiosko()
  const hayItems = carrito.items.length > 0
  const noAlcanza = medio === 'efectivo' && recibido !== null && recibido < carrito.total

  return (
    <div className={`flex flex-col ${props.enHoja ? '' : 'h-full min-h-0'}`}>
      <div className="papel flex min-h-0 flex-1 rotate-[1.2deg] flex-col px-6 pt-5 pb-14 font-mono text-[13px]">
        <p className="truncate text-center font-semibold tracking-[0.12em] uppercase">{kiosko?.nombre ?? 'Kioskardo'}</p>
        <Guiones />

        <div className={`-mx-2 px-2 ${props.enHoja ? '' : 'min-h-0 flex-1 overflow-y-auto'}`}>
          {hayItems ? (
            <ul className="flex flex-col gap-1.5">
              {carrito.items.map((item) => (
                <LineaVenta key={item.id} item={item} producto={props.productoDe(item.producto_id)} carrito={carrito} />
              ))}
              {carrito.descuentos.map((descuento) => (
                <li key={descuento.promo_id} className="flex animate-entra items-start gap-2 font-semibold text-papel-rojo">
                  <span className="min-w-0 flex-1 break-words uppercase">Promo {descuento.nombre}</span>
                  <span className="shrink-0">−{formatearPesosCorto(descuento.monto)}</span>
                  <BotonLinea etiqueta={`Quitar la promo ${descuento.nombre}`} alTocar={() => carrito.quitarPromo(descuento.promo_id)}>
                    ×
                  </BotonLinea>
                </li>
              ))}
            </ul>
          ) : ultimaVenta ? (
            <VentaHecha {...ultimaVenta} alVerTicket={props.alVerTicket} />
          ) : (
            <p className="py-10 text-center font-sans text-sm text-papel-tenue">Tocá un producto o escaneá un código</p>
          )}
        </div>

        {hayItems && (
          <>
            <Guiones />
            {carrito.descuentos.length > 0 && (
              <p className="flex justify-between text-papel-tenue">
                <span>SUBTOTAL</span>
                <span>{formatearPesosCorto(carrito.subtotal)}</span>
              </p>
            )}
            <p className="@container flex items-baseline justify-between gap-3">
              <span className="font-semibold tracking-[0.1em]">TOTAL</span>
              <span
                key={carrito.total}
                style={letraQueEntra(formatearPesosCorto(carrito.total), 52, '75cqi')}
                className="origin-right animate-pulso font-display leading-none whitespace-nowrap"
              >
                {formatearPesosCorto(carrito.total)}
              </span>
            </p>
            {carrito.descuentos.length > 0 && (
              <p key={carrito.subtotal - carrito.total} className="animate-pop text-right font-semibold text-papel-verde">
                AHORRA {formatearPesosCorto(carrito.subtotal - carrito.total)}
              </p>
            )}

            <div role="group" aria-label="Medio de pago" className="mt-3 flex flex-wrap gap-x-3.5 font-display text-xl leading-none">
              {MEDIOS_PAGO.map((m) => (
                <button
                  key={m.valor}
                  onClick={() => props.alCambiarMedio(m.valor)}
                  aria-pressed={medio === m.valor}
                  className={`min-h-10 ${medio === m.valor ? 'onda text-papel-rojo!' : 'hover:text-papel-rojo'}`}
                >
                  {m.corto}
                </button>
              ))}
            </div>
            {medio === 'efectivo' && <VueltoOpcional total={carrito.total} recibido={recibido} alCambiar={props.alCambiarRecibido} />}
          </>
        )}
      </div>

      <div className="relative flex shrink-0 items-start justify-between gap-2 pl-1">
        <div className="flex flex-col pt-1">
          {hayItems && (
            <button onClick={() => confirm('¿Vaciar el ticket?') && carrito.vaciar()} className={accionChica}>
              <span aria-hidden="true">×</span> Vaciar el ticket
            </button>
          )}
          <button onClick={props.alVarios} className={accionChica}>
            <span aria-hidden="true">+</span> Monto suelto
          </button>
          {hayItems && (
            <button onClick={props.alDosMedios} className={accionChica}>
              <span aria-hidden="true">÷</span> Paga con dos medios
            </button>
          )}
        </div>
        <button
          onClick={props.alCobrar}
          disabled={!hayItems || noAlcanza}
          className="sello -mt-12 h-[136px] w-[136px] shrink-0 px-3 xl:h-[150px] xl:w-[150px]"
        >
          <span className="font-display text-[34px] leading-none italic">Cobrar</span>{' '}
          {hayItems && (
            <span style={letraQueEntra(formatearPesosCorto(carrito.total), 12, '104px', 0.6)} className="mt-1 font-mono font-semibold whitespace-nowrap">
              {formatearPesosCorto(carrito.total)}
            </span>
          )}
        </button>
      </div>
    </div>
  )
}

// Línea punteada de ticket. Es un borde y no texto: así ocupa justo el ancho del papel.
function Guiones() {
  return <div aria-hidden="true" className="my-3 shrink-0 border-t-2 border-dashed border-papel-tenue/40" />
}

function VentaHecha({ venta, vuelto, alVerTicket }: { venta: Venta; vuelto: number; alVerTicket: (venta: Venta) => void }) {
  return (
    <div className="@container flex animate-sube flex-col items-center gap-2 py-4 text-center">
      <p className="font-semibold tracking-[0.1em] text-papel-verde">VENTA REGISTRADA · {formatearHora(venta.creado_en)}</p>
      <p style={letraQueEntra(formatearPesosCorto(venta.total), 48, '100cqi')} className="font-display leading-none whitespace-nowrap">
        {formatearPesosCorto(venta.total)}
      </p>
      {vuelto > 0 && (
        <div className="mt-2 w-full animate-pop">
          <p className="text-papel-tenue">VUELTO</p>
          <p style={letraQueEntra(formatearPesosCorto(vuelto), 60, '100cqi')} className="font-display leading-none whitespace-nowrap text-papel-verde">
            {formatearPesosCorto(vuelto)}
          </p>
        </div>
      )}
      <button onClick={() => alVerTicket(venta)} className="mt-2 inline-flex min-h-11 items-center gap-2 font-sans text-sm font-semibold text-papel-tenue hover:text-papel-tinta">
        <IconoRecibo tamano={16} /> Ver el ticket
      </button>
    </div>
  )
}

function LineaVenta({ item, producto, carrito }: { item: ItemCarrito; producto: Producto | undefined; carrito: Carrito }) {
  const porUnidad = item.unidad !== 'kg' && !!producto && !producto.precio_libre
  const { cantidad, detalle } = describirLinea(item, producto)

  return (
    <li className="group animate-entra">
      <div className="flex items-start gap-2">
        <span className="shrink-0">{item.unidad === 'kg' ? cantidad : item.cantidad}</span>
        <span className="min-w-0 flex-1 break-words">{item.nombre}</span>
        <span className="shrink-0">{formatearPesosCorto(item.subtotal)}</span>
      </div>
      <div className="flex items-center justify-end gap-1 text-papel-tenue">
        <span className="mr-auto pl-5 text-[11px]">{detalle}</span>
        {porUnidad && (
          <>
            <BotonLinea etiqueta={`Uno menos de ${item.nombre}`} alTocar={() => carrito.cambiarCantidad(item.id, item.cantidad - 1)}>
              −
            </BotonLinea>
            <BotonLinea etiqueta={`Uno más de ${item.nombre}`} alTocar={() => carrito.cambiarCantidad(item.id, item.cantidad + 1)}>
              +
            </BotonLinea>
          </>
        )}
        <BotonLinea etiqueta={`Sacar ${item.nombre}`} alTocar={() => carrito.quitar(item.id)}>
          ×
        </BotonLinea>
      </div>
    </li>
  )
}

function BotonLinea({ etiqueta, alTocar, children }: { etiqueta: string; alTocar: () => void; children: string }) {
  return (
    <button
      onClick={alTocar}
      aria-label={etiqueta}
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-sans text-base leading-none text-papel-tenue hover:bg-papel-tinta/10 hover:text-papel-tinta pointer-coarse:h-10 pointer-coarse:w-10"
    >
      {children}
    </button>
  )
}
