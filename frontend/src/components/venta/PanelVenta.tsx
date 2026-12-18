import type { ReactElement } from 'react'
import type { Carrito, ItemCarrito } from '../../hooks/useCarrito'
import { datosCategoria } from '../../lib/categorias'
import { formatearPesosCorto } from '../../lib/dinero'
import { botonPrimario, botonSecundario } from '../../lib/estilos'
import { describirLinea } from '../../lib/lineaVenta'
import { MEDIOS_PAGO } from '../../lib/mediosPago'
import type { MedioPago, Producto, Venta } from '../../lib/modelos'
import { IconoBasura, IconoEfectivo, IconoPromo, IconoQr, IconoRecibo, IconoTarjeta, IconoTilde, IconoTransferencia, type PropsIcono } from '../Iconos'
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
  // Dentro de la hoja del celular el título ya lo pone el modal.
  enHoja?: boolean
}

export function PanelVenta(props: Props) {
  const { carrito, medio, recibido, ultimaVenta } = props
  const hayItems = carrito.items.length > 0
  const articulos = carrito.items.reduce((suma, i) => suma + (i.unidad === 'kg' ? 1 : i.cantidad), 0)
  const noAlcanza = medio === 'efectivo' && recibido !== null && recibido < carrito.total

  return (
    <div className="flex h-full flex-col gap-3.5">
      <div className="flex items-center gap-2.5">
        <div className="min-w-0 flex-1">
          {!props.enHoja && <h2 className="text-[17px] font-semibold">Venta actual</h2>}
          <p className="text-xs text-tenue">{hayItems ? `${articulos} ${articulos === 1 ? 'artículo' : 'artículos'}` : 'Sin productos'}</p>
        </div>
        <button onClick={props.alVarios} className="h-9 rounded-full bg-elevado px-3.5 text-sm font-semibold text-tinta-suave hover:text-tinta">
          Varios $
        </button>
        {hayItems && (
          <button
            onClick={() => confirm('¿Vaciar la venta?') && carrito.vaciar()}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-elevado text-tenue hover:text-tinta"
            aria-label="Vaciar la venta"
          >
            <IconoBasura tamano={16} />
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {hayItems ? (
          <ul className="flex flex-col gap-1">
            {carrito.items.map((item) => (
              <LineaVenta key={item.id} item={item} producto={props.productoDe(item.producto_id)} carrito={carrito} />
            ))}
            {carrito.descuentos.map((descuento) => (
              <li key={descuento.promo_id} className="flex animate-entra items-center gap-3 rounded-xl bg-acento/12 py-1.5 pr-1 pl-2.5 text-acento">
                <IconoPromo tamano={18} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{descuento.nombre}</p>
                  <p className="text-xs text-tenue">Promo</p>
                </div>
                <span className="text-sm font-bold">−{formatearPesosCorto(descuento.monto)}</span>
                <BotonChico etiqueta={`Quitar la promo ${descuento.nombre}`} alTocar={() => carrito.quitarPromo(descuento.promo_id)}>
                  ×
                </BotonChico>
              </li>
            ))}
          </ul>
        ) : ultimaVenta ? (
          <div className="flex animate-sube flex-col gap-3 pt-2">
            <p className="flex items-center gap-2 text-sm font-semibold text-ok">
              <IconoTilde tamano={18} /> Venta registrada
            </p>
            <p className="text-4xl font-extrabold tracking-tight">{formatearPesosCorto(ultimaVenta.venta.total)}</p>
            {ultimaVenta.vuelto > 0 && (
              <div className="animate-pop rounded-2xl bg-acento px-4 py-3 text-fondo">
                <p className="text-sm font-semibold opacity-70">Vuelto</p>
                <p className="text-4xl font-extrabold tracking-tight">{formatearPesosCorto(ultimaVenta.vuelto)}</p>
              </div>
            )}
            <button onClick={() => props.alVerTicket(ultimaVenta.venta)} className={`${botonSecundario} -ml-2 flex items-center gap-2 self-start px-3 py-2 text-sm`}>
              <IconoRecibo tamano={18} />
              Ver ticket
            </button>
          </div>
        ) : (
          <p className="pt-9 text-center text-sm text-tenue">Tocá un producto o escaneá un código</p>
        )}
      </div>

      {carrito.descuentos.length > 0 && (
        <p className="-mb-2 flex justify-between text-[13px] text-tenue">
          <span>Sin promos {formatearPesosCorto(carrito.subtotal)}</span>
          <span key={carrito.total} className="animate-pop font-semibold text-acento">
            Ahorra {formatearPesosCorto(carrito.subtotal - carrito.total)}
          </span>
        </p>
      )}
      <div className="flex items-end justify-between">
        <span className="pb-2 text-[13px] text-tenue">Total</span>
        <span key={carrito.total} className="origin-bottom-right animate-pulso text-[44px] leading-none font-extrabold tracking-tight lg:text-[52px]">
          {formatearPesosCorto(carrito.total)}
        </span>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-xs text-tenue">Medio de pago</span>
        <div role="group" aria-label="Medio de pago" className="grid grid-cols-5 gap-1.5">
          {MEDIOS_PAGO.map((m) => {
            const Icono = ICONO_MEDIO[m.valor]
            const elegido = medio === m.valor
            return (
              <button
                key={m.valor}
                onClick={() => props.alCambiarMedio(m.valor)}
                aria-pressed={elegido}
                className={`flex h-[58px] flex-col items-center justify-center gap-1 rounded-xl transition ${elegido ? 'bg-tinta text-fondo' : 'bg-elevado text-tinta-suave hover:text-tinta'}`}
              >
                <Icono tamano={19} />
                <span className="text-[11px] font-semibold">{m.corto}</span>
              </button>
            )
          })}
        </div>
      </div>

      {medio === 'efectivo' && hayItems && <VueltoOpcional total={carrito.total} recibido={recibido} alCambiar={props.alCambiarRecibido} />}

      <button onClick={props.alCobrar} disabled={!hayItems || noAlcanza} className={`${botonPrimario} h-[54px] shrink-0 text-[17px] font-extrabold`}>
        Cobrar {formatearPesosCorto(carrito.total)}
      </button>
      {hayItems && (
        <button onClick={props.alDosMedios} className="-mt-1.5 self-center text-sm text-tenue underline underline-offset-4 hover:text-tinta">
          Pagar con dos medios
        </button>
      )}
    </div>
  )
}

const ICONO_MEDIO: Record<MedioPago, (p: PropsIcono) => ReactElement> = {
  efectivo: IconoEfectivo,
  debito: IconoTarjeta,
  credito: IconoTarjeta,
  transferencia: IconoTransferencia,
  qr: IconoQr,
}

function LineaVenta({ item, producto, carrito }: { item: ItemCarrito; producto: Producto | undefined; carrito: Carrito }) {
  const esPesable = item.unidad === 'kg'
  const esLibre = !producto || producto.precio_libre
  const { cantidad, detalle } = describirLinea(item, producto)

  const cat = datosCategoria(producto?.categoria)

  return (
    <li className="flex animate-entra items-center gap-3 rounded-xl py-1.5">
      <span className={`h-9 w-2 shrink-0 rounded-full ${cat?.color ?? 'bg-borde'}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm">{item.nombre}</p>
        <p className="truncate text-xs text-tenue">
          {cantidad} · {detalle}
        </p>
      </div>
      <div className="flex flex-col items-end">
        <span className="text-sm font-semibold">{formatearPesosCorto(item.subtotal)}</span>
        <div className="-mr-1.5 flex">
          {!esPesable && !esLibre && (
            <>
              <BotonChico etiqueta="Uno menos" alTocar={() => carrito.cambiarCantidad(item.id, item.cantidad - 1)}>
                −
              </BotonChico>
              <BotonChico etiqueta="Uno más" alTocar={() => carrito.cambiarCantidad(item.id, item.cantidad + 1)}>
                +
              </BotonChico>
            </>
          )}
          <BotonChico etiqueta="Quitar" alTocar={() => carrito.quitar(item.id)}>
            ×
          </BotonChico>
        </div>
      </div>
    </li>
  )
}

function BotonChico({ etiqueta, alTocar, children }: { etiqueta: string; alTocar: () => void; children: string }) {
  return (
    <button onClick={alTocar} aria-label={etiqueta} className="flex h-7 w-7 items-center justify-center rounded-full text-base leading-none text-tenue hover:bg-elevado hover:text-tinta">
      {children}
    </button>
  )
}
