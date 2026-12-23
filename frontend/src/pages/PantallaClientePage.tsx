import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../components/Avatar'
import { EstadoSala } from '../components/EstadoSala'
import { usePantallaEncendida } from '../hooks/usePantallaEncendida'
import { useVivo } from '../hooks/useVivo'
import { CATEGORIAS } from '../lib/categorias'
import { db } from '../lib/db'
import { formatearPesosCorto } from '../lib/dinero'
import { diaYMes, hoyArgentina } from '../lib/fechas'
import { botonSecundario, letraQueEntra } from '../lib/estilos'
import { useKiosko } from '../lib/kiosko'
import { MEDIOS_PAGO } from '../lib/mediosPago'
import type { Producto, Promo } from '../lib/modelos'
import { describirRegla, estaVigente, usePromos } from '../lib/promos'
import type { VentaEnVivo } from '../lib/vivo'

const SALUDO_DESPUES_DE_MS = 20_000

// Lo que ve el cliente en otro dispositivo: la venta que arma la caja, en vivo.
export function PantallaClientePage() {
  const kiosko = useKiosko()
  const [venta, setVenta] = useState<VentaEnVivo | null>(null)
  const [graciasVencidas, setGraciasVencidas] = useState<string | null>(null)
  const { estado, cajas } = useVivo('pantalla', (mensaje) => {
    if (mensaje.tipo === 'venta') setVenta(mensaje.venta)
    if (mensaje.tipo === 'cajas' && mensaje.conectadas === 0) setVenta(null)
  })
  usePantallaEncendida()

  const cobrada = venta && venta.items.length === 0 ? venta.cobrada : null
  const idCobrada = cobrada?.id

  // Por id y no por objeto: la caja reenvía el mismo estado y eso no tiene que reiniciar la espera.
  useEffect(() => {
    if (!idCobrada) return
    const espera = setTimeout(() => setGraciasVencidas(idCobrada), SALUDO_DESPUES_DE_MS)
    return () => clearTimeout(espera)
  }, [idCobrada])

  const atiende = venta?.atiende ?? null

  return (
    <div className="relative flex h-full flex-col gap-6 overflow-hidden px-6 py-5 text-tinta md:px-12 md:py-9">
      <header className="relative flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <span className="flex min-w-0 items-center gap-3.5">
          <span className="truncate font-display text-[28px] italic md:text-[34px]">{kiosko?.nombre ?? 'Kioskardo'}</span>
        </span>
        <span className="flex shrink-0 items-center gap-4">
          <EstadoSala estado={estado} cajas={cajas} />
          <BotonPantallaCompleta />
          {atiende && (
            <span className="flex h-12 items-center gap-2.5">
              <Avatar id={atiende.id} nombre={atiende.nombre} />
              <span className="text-lg text-tenue">
                Te atiende <b className="text-tinta">{atiende.nombre.split(' ')[0]}</b>
              </span>
            </span>
          )}
        </span>
      </header>

      {venta && venta.items.length > 0 ? (
        <VentaEnCurso venta={venta} />
      ) : cobrada && cobrada.id !== graciasVencidas ? (
        <Gracias total={cobrada.total} vuelto={cobrada.vuelto} />
      ) : (
        <Hola />
      )}
    </div>
  )
}

function VentaEnCurso({ venta }: { venta: VentaEnVivo }) {
  const lista = useRef<HTMLUListElement>(null)
  const vuelto = venta.recibido !== null && venta.recibido >= venta.total ? venta.recibido - venta.total : null
  const descuentos = venta.descuentos ?? []
  const ahorro = descuentos.reduce((suma, d) => suma + d.monto, 0)

  // El último producto que se agrega queda abajo: la lista baja sola para que se vea.
  useEffect(() => {
    lista.current?.scrollTo({ top: lista.current.scrollHeight, behavior: 'smooth' })
  }, [venta.items.length])

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-8 lg:flex-row lg:gap-16">
      <section aria-label="Tu compra" className="papel flex min-h-0 -rotate-1 flex-col px-7 pt-6 pb-5 font-mono text-lg md:text-[19px] lg:w-[560px] lg:shrink-0">
        <ul ref={lista} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
          {venta.items.map((linea, indice) => (
            <li key={linea.id} className={`flex shrink-0 animate-entra flex-wrap items-start gap-x-3 ${indice === venta.items.length - 1 ? 'font-semibold' : ''}`}>
              <span className="shrink-0">{linea.cantidad.replace(' ×', '')}</span>
              <span className="min-w-[10ch] flex-1 break-words">{linea.nombre}</span>
              <span className="ml-auto shrink-0">{formatearPesosCorto(linea.subtotal)}</span>
            </li>
          ))}
          {descuentos.map((descuento) => (
            <li key={descuento.id} className="flex shrink-0 animate-entra flex-wrap items-start gap-x-3 font-semibold text-papel-rojo">
              <span className="min-w-[10ch] flex-1 break-words uppercase">Promo {descuento.nombre}</span>
              <span className="ml-auto shrink-0">−{formatearPesosCorto(descuento.monto)}</span>
            </li>
          ))}
        </ul>
        {ahorro > 0 && (
          <p className="mt-4 flex shrink-0 justify-between border-t-2 border-dashed border-papel-tenue/40 pt-3 text-base text-papel-tenue">
            <span>SUBTOTAL</span>
            <span>{formatearPesosCorto(venta.total + ahorro)}</span>
          </p>
        )}
      </section>

      <section className="@container flex min-w-0 shrink-0 flex-col lg:flex-1">
        <p className="font-mono text-sm tracking-[0.12em] text-tenue md:text-base">TOTAL A PAGAR</p>
        <p
          key={`total-${venta.total}`}
          style={letraQueEntra(formatearPesosCorto(venta.total), 190, '100cqi')}
          className="origin-left animate-pulso font-display leading-[0.9] whitespace-nowrap"
        >
          {formatearPesosCorto(venta.total)}
        </p>
        {ahorro > 0 && (
          <p key={`ahorro-${ahorro}`} className="mt-4 animate-pop font-display text-3xl text-ok italic md:text-[40px]">
            Ahorrás {formatearPesosCorto(ahorro)} con promos
          </p>
        )}
        <span className="flex-1" />
        {venta.recibido !== null && (
          <div className="mt-6 flex flex-wrap items-baseline gap-x-10 gap-y-2">
            <p className="flex items-baseline gap-4">
              <span className="font-mono text-sm tracking-[0.12em] text-tenue">EFECTIVO</span>
              <span className="font-display text-4xl md:text-5xl">{formatearPesosCorto(venta.recibido)}</span>
            </p>
            {vuelto !== null && (
              <p className="flex animate-pop items-baseline gap-4">
                <span className="font-mono text-sm tracking-[0.12em] text-tenue">TU VUELTO</span>
                <span className="font-display text-6xl text-ok md:text-7xl">{formatearPesosCorto(vuelto)}</span>
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  )
}

function Gracias({ total, vuelto }: { total: number; vuelto: number }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-8 text-center">
      <span className="sello h-40 w-40 animate-sella md:h-52 md:w-52">
        <span className="font-display text-4xl italic md:text-5xl">Pagado</span>{' '}
        <span className="mt-1 font-mono text-sm font-semibold">{formatearPesosCorto(total)}</span>
      </span>
      <p className="animate-sube font-display text-7xl md:text-[140px] md:leading-[.95]">¡Gracias!</p>
      {vuelto > 0 && (
        <p className="flex animate-sube items-baseline gap-4 [animation-delay:150ms]">
          <span className="font-mono text-base tracking-[0.12em] text-tenue">TU VUELTO</span>
          <span className="font-display text-6xl text-ok md:text-8xl">{formatearPesosCorto(vuelto)}</span>
        </p>
      )}
      <p className="font-display text-2xl text-tenue italic md:text-3xl">¡Que tengas buen día!</p>
    </div>
  )
}

// Lo que ve el cliente mientras no hay una venta. Promos la muestra en chico como vista previa.
export function Hola() {
  const productos = useLiveQuery(() => db.productos.filter((p) => p.activo).toArray(), [])
  const promos = usePromos()
  const hoy = hoyArgentina()
  const vigentes = (promos ?? []).filter((p) => estaVigente(p, hoy)).slice(0, 6)
  const categorias = CATEGORIAS.map((c) => ({ ...c, cantidad: productos?.filter((p) => p.categoria === c.valor).length ?? 0 })).filter((c) => c.cantidad > 0)

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-10 lg:flex-row lg:gap-16">
      <div className="flex animate-sube flex-col justify-center gap-5 lg:w-[460px] lg:shrink-0">
        <p className="font-display text-8xl leading-[.9] md:text-[140px]">¡Hola!</p>
        <p className="font-display text-3xl leading-snug text-tenue italic md:text-4xl">En un momento te muestro lo que vas llevando.</p>
        <p className="mt-2 font-mono text-base tracking-[0.06em] text-tenue">
          {MEDIOS_PAGO.map((m) => m.nombre.toUpperCase()).join(' · ')}
        </p>
      </div>
      <div className="flex min-h-0 flex-1 flex-col justify-center gap-5">
        <p className="font-mono text-base tracking-[0.12em] text-tenue">{vigentes.length > 0 ? 'PROMOS DE HOY' : 'EN EL KIOSCO'}</p>
        <ul className="flex min-h-0 flex-col gap-4 overflow-hidden">
          {vigentes.length > 0
            ? vigentes.map((promo, indice) => <RenglonPromo key={promo.id} promo={promo} productos={productos ?? []} indice={indice} />)
            : categorias.slice(0, 8).map((c, indice) => (
                <li key={c.valor} style={{ animationDelay: `${indice * 70}ms` }} className="flex animate-sube items-baseline gap-4 font-display text-4xl md:text-5xl">
                  <span className="min-w-0 truncate">{c.nombre}</span>
                  <span aria-hidden="true" className="puntos" />
                  <span className="shrink-0 font-mono text-xl text-tenue">{c.cantidad}</span>
                </li>
              ))}
        </ul>
      </div>
    </div>
  )
}

// Como en una carta: el nombre, puntos y la regla en rojo. El destacado muestra el producto y no el nombre de la promo.
function RenglonPromo({ promo, productos, indice }: { promo: Promo; productos: Producto[]; indice: number }) {
  const primero = productos.find((p) => p.id === promo.productos[0]?.producto_id)
  const izquierda = promo.tipo === 'destacado' ? (primero?.nombre ?? promo.nombre) : promo.nombre
  return (
    <li style={{ animationDelay: `${indice * 70}ms` }} className="animate-sube">
      <p className="flex items-baseline gap-4 font-display text-[34px] leading-tight md:text-[44px]">
        <span className="min-w-0 break-words">{izquierda}</span>
        <span aria-hidden="true" className="puntos" />
        <span className="max-w-[45%] shrink-0 text-right text-acento italic">{describirRegla(promo)}</span>
      </p>
      {promo.hasta && <p className="font-mono text-sm text-tenue">hasta el {diaYMes(promo.hasta)}</p>}
    </li>
  )
}

// El navegador solo deja pasar a pantalla completa después de un toque: no se puede hacer solo.
function BotonPantallaCompleta() {
  const [completa, setCompleta] = useState(() => document.fullscreenElement !== null)

  useEffect(() => {
    const actualizar = () => setCompleta(document.fullscreenElement !== null)
    document.addEventListener('fullscreenchange', actualizar)
    return () => document.removeEventListener('fullscreenchange', actualizar)
  }, [])

  if (completa || !document.fullscreenEnabled) return null
  return (
    <button onClick={() => void document.documentElement.requestFullscreen().catch(() => {})} className={`${botonSecundario} px-3 py-2 text-sm`}>
      Pantalla completa
    </button>
  )
}
