import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../components/Avatar'
import { EstadoSala } from '../components/EstadoSala'
import { IconoEfectivo, IconoPromo, IconoTilde } from '../components/Iconos'
import { usePantallaEncendida } from '../hooks/usePantallaEncendida'
import { useVivo } from '../hooks/useVivo'
import { CATEGORIAS, datosCategoria } from '../lib/categorias'
import { db } from '../lib/db'
import { formatearPesosCorto } from '../lib/dinero'
import { diaYMes, hoyArgentina } from '../lib/fechas'
import { botonSecundario } from '../lib/estilos'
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
    <div className="relative flex h-full flex-col gap-6 overflow-hidden bg-fondo px-6 py-5 text-tinta md:px-10 md:py-9">
      <header className="relative flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <span className="flex min-w-0 items-center gap-3.5">
          <img src="/logo.svg" alt="" className="h-11 w-11 shrink-0" />
          <span className="truncate text-xl font-bold md:text-[22px]">{kiosko?.nombre ?? 'Kioskardo'}</span>
        </span>
        <span className="flex shrink-0 items-center gap-4">
          <EstadoSala estado={estado} cajas={cajas} />
          <BotonPantallaCompleta />
          {atiende && (
            <span className="flex h-12 items-center gap-2.5 rounded-full bg-tarjeta pr-[18px] pl-1.5">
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
  const unidades = venta.items.length
  const descuentos = venta.descuentos ?? []
  const ahorro = descuentos.reduce((suma, d) => suma + d.monto, 0)

  // El último producto que se agrega queda abajo: la lista baja sola para que se vea.
  useEffect(() => {
    lista.current?.scrollTo({ top: lista.current.scrollHeight, behavior: 'smooth' })
  }, [venta.items.length])

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6 lg:flex-row lg:gap-7">
      <ul ref={lista} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
        {venta.items.map((linea, indice) => {
          const ultima = indice === venta.items.length - 1
          const cat = datosCategoria(linea.categoria)
          return (
            <li
              key={linea.id}
              className={`flex min-h-[88px] shrink-0 animate-entra items-center gap-4 rounded-[20px] py-3 pr-6 pl-3.5 md:gap-5 ${
                ultima ? `${cat?.color ?? 'bg-tinta'} text-fondo` : (cat?.suave ?? 'bg-tarjeta')
              }`}
            >
              <span
                className={`flex h-[62px] min-w-[62px] shrink-0 items-center justify-center rounded-[15px] px-2 text-xl font-extrabold md:text-2xl ${
                  ultima ? 'bg-black/12' : `${cat?.color ?? 'bg-elevado'} text-fondo`
                }`}
              >
                {linea.cantidad}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-2xl font-bold md:text-[28px]">{linea.nombre}</p>
                <p className={`truncate md:text-lg ${ultima ? 'text-black/70' : 'text-tenue'}`}>{ultima ? `Recién agregado · ${linea.detalle}` : linea.detalle}</p>
              </div>
              <span className="shrink-0 text-2xl font-extrabold tracking-tight md:text-[32px]">{formatearPesosCorto(linea.subtotal)}</span>
            </li>
          )
        })}
        {descuentos.map((descuento) => (
          <li key={descuento.id} className="flex min-h-[76px] shrink-0 animate-entra items-center gap-4 rounded-[20px] bg-acento/12 py-3 pr-6 pl-3.5 text-acento md:gap-5">
            <span className="flex h-[52px] min-w-[62px] items-center justify-center rounded-[15px] bg-acento text-fondo">
              <IconoPromo tamano={28} />
            </span>
            <p className="min-w-0 flex-1 truncate text-2xl font-bold md:text-[28px]">{descuento.nombre}</p>
            <span className="shrink-0 text-2xl font-extrabold tracking-tight md:text-[32px]">−{formatearPesosCorto(descuento.monto)}</span>
          </li>
        ))}
      </ul>

      <section className="flex shrink-0 flex-col gap-4 rounded-[28px] bg-panel p-6 md:p-[30px] lg:w-[410px]">
        <p className="flex justify-between text-lg text-tenue md:text-xl">
          <span>Total a pagar</span>
          <span>
            {unidades} {unidades === 1 ? 'producto' : 'productos'}
          </span>
        </p>
        <p key={`total-${venta.total}`} className="animate-pulso text-6xl font-extrabold tracking-tight whitespace-nowrap md:text-[84px] md:leading-none">
          {formatearPesosCorto(venta.total)}
        </p>
        {ahorro > 0 && (
          <p key={`ahorro-${ahorro}`} className="animate-pop self-start rounded-full bg-acento px-4 py-1.5 text-lg font-bold text-fondo">
            Ahorrás {formatearPesosCorto(ahorro)} con promos
          </p>
        )}
        <span className="flex-1" />
        {venta.recibido !== null && (
          <div className="flex h-[70px] items-center gap-3.5 rounded-[18px] bg-elevado px-5">
            <span className="flex h-[42px] w-[42px] items-center justify-center rounded-xl bg-acento text-fondo">
              <IconoEfectivo tamano={24} />
            </span>
            <span className="flex-1 text-xl">Efectivo</span>
            <span className="text-2xl font-bold">{formatearPesosCorto(venta.recibido)}</span>
          </div>
        )}
        {vuelto !== null && (
          <div className="animate-pop rounded-[22px] bg-acento px-6 py-5 text-fondo">
            <p className="text-xl font-semibold opacity-70">Tu vuelto</p>
            <p className="text-6xl leading-none font-extrabold tracking-tight">{formatearPesosCorto(vuelto)}</p>
          </div>
        )}
      </section>
    </div>
  )
}

function Gracias({ total, vuelto }: { total: number; vuelto: number }) {
  return (
    <>
      <Confeti />
      <div className="relative flex flex-1 flex-col items-center justify-center gap-6 text-center">
        <span className="flex h-28 w-28 animate-pop items-center justify-center rounded-full bg-acento text-fondo">
          <IconoTilde tamano={60} />
        </span>
        <p className="animate-sube text-7xl font-extrabold tracking-tighter md:text-[150px] md:leading-[.95]">¡Gracias!</p>
        <div className="flex animate-sube flex-wrap justify-center gap-3.5 [animation-delay:150ms]">
          <span className="flex min-w-[220px] flex-col gap-1 rounded-[22px] bg-tarjeta px-8 py-5">
            <span className="text-lg text-tenue">Total</span>
            <span className="text-5xl font-extrabold">{formatearPesosCorto(total)}</span>
          </span>
          {vuelto > 0 && (
            <span className="flex min-w-[220px] flex-col gap-1 rounded-[22px] bg-acento px-8 py-5 text-fondo">
              <span className="text-lg font-semibold opacity-70">Tu vuelto</span>
              <span className="text-5xl font-extrabold">{formatearPesosCorto(vuelto)}</span>
            </span>
          )}
        </div>
        <p className="text-xl text-tenue md:text-2xl">¡Que tengas buen día!</p>
      </div>
    </>
  )
}

function Hola() {
  const productos = useLiveQuery(() => db.productos.filter((p) => p.activo).toArray(), [])
  const promos = usePromos()
  const hoy = hoyArgentina()
  const vigentes = (promos ?? []).filter((p) => estaVigente(p, hoy)).slice(0, 6)
  const categorias = CATEGORIAS.map((c) => ({ ...c, cantidad: productos?.filter((p) => p.categoria === c.valor).length ?? 0 })).filter((c) => c.cantidad > 0)
  const hayMosaico = vigentes.length > 0 || categorias.length > 0

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-8 lg:flex-row lg:gap-10">
      <div className={`flex animate-sube flex-col justify-center gap-5 ${hayMosaico ? 'lg:w-[430px] lg:shrink-0' : 'flex-1 items-center text-center'}`}>
        <p className="text-8xl leading-[.9] font-extrabold tracking-tighter md:text-[132px]">¡Hola!</p>
        <p className="text-2xl leading-snug text-tenue md:text-[28px]">En un momento te muestro lo que vas llevando.</p>
        <div className="mt-2 flex flex-wrap gap-2.5">
          {MEDIOS_PAGO.map((m) => (
            <span key={m.valor} className="flex h-11 items-center rounded-full bg-tarjeta px-[18px] text-lg font-semibold text-tinta-suave">
              {m.nombre}
            </span>
          ))}
        </div>
      </div>
      {vigentes.length > 0 ? (
        <div className="flex min-h-0 flex-1 flex-col gap-4">
          <p className="text-xl font-bold text-tenue">Promos de hoy</p>
          <ul className="grid min-h-0 flex-1 auto-rows-fr grid-cols-1 gap-3.5 md:grid-cols-2">
            {vigentes.map((promo, indice) => (
              <MosaicoPromo key={promo.id} promo={promo} productos={productos ?? []} indice={indice} />
            ))}
          </ul>
        </div>
      ) : (
        categorias.length > 0 && (
          <div className="flex min-h-0 flex-1 flex-col gap-4">
            <p className="text-xl font-bold text-tenue">En el kiosco</p>
            <ul className="grid min-h-0 flex-1 auto-rows-fr grid-cols-2 gap-3.5 md:grid-cols-3">
              {categorias.slice(0, 6).map((c, indice) => (
                <li key={c.valor} style={{ animationDelay: `${indice * 70}ms` }} className={`flex animate-sube flex-col justify-end gap-1 rounded-[22px] p-5 text-fondo ${c.color}`}>
                  <span className="text-2xl font-extrabold md:text-[28px]">{c.nombre}</span>
                  <span className="text-lg font-semibold opacity-70">
                    {c.cantidad} {c.cantidad === 1 ? 'producto' : 'productos'}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )
      )}
    </div>
  )
}

// La regla va grande salvo en el combo y el destacado, donde lo que dice algo es el nombre.
function MosaicoPromo({ promo, productos, indice }: { promo: Promo; productos: Producto[]; indice: number }) {
  const primero = productos.find((p) => p.id === promo.productos[0]?.producto_id)
  const categoria = datosCategoria(primero?.categoria)
  const nombreGrande = promo.tipo === 'combo' || promo.tipo === 'destacado'
  const abajo = promo.tipo === 'destacado' ? (primero?.nombre ?? '') : nombreGrande ? describirRegla(promo) : promo.nombre
  return (
    <li style={{ animationDelay: `${indice * 70}ms` }} className={`flex animate-sube flex-col justify-end gap-1 rounded-[22px] p-5 text-fondo ${categoria?.color ?? 'bg-tinta'}`}>
      <span className="text-2xl leading-tight font-extrabold tracking-tight md:text-[30px]">{nombreGrande ? promo.nombre : describirRegla(promo)}</span>
      <span className="text-lg leading-snug font-semibold opacity-70">
        {abajo}
        {promo.hasta && ` · hasta el ${diaYMes(promo.hasta)}`}
      </span>
    </li>
  )
}

const PUNTOS = [
  [7, 18, 26, 'bg-salvia'],
  [16, 65, 18, 'bg-rosa'],
  [12, 82, 30, 'bg-lavanda'],
  [84, 19, 24, 'bg-manteca'],
  [91, 52, 34, 'bg-celeste'],
  [79, 80, 18, 'bg-damasco'],
  [27, 31, 14, 'bg-rosa'],
  [73, 37, 16, 'bg-salvia'],
] as const

function Confeti() {
  return PUNTOS.map(([x, y, tamano, color], indice) => (
    <span
      key={indice}
      aria-hidden="true"
      style={{ left: `${x}%`, top: `${y}%`, width: tamano, height: tamano, animationDelay: `${indice * 230}ms` }}
      className={`absolute animate-flota ${indice % 3 ? 'rounded-full' : 'rounded-md'} ${color}`}
    />
  ))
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
