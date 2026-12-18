import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { EstadoSala } from '../components/EstadoSala'
import { IconoTilde } from '../components/Iconos'
import { MarcoEscaneo, VisorCamara } from '../components/VisorCamara'
import { useLectorCamara } from '../hooks/useLectorCamara'
import { usePantallaEncendida } from '../hooks/usePantallaEncendida'
import { useVivo } from '../hooks/useVivo'
import { camaraDisponible } from '../lib/camara'
import { formatearPesosCorto } from '../lib/dinero'
import { datosCategoria } from '../lib/categorias'
import { buscarPorCodigo } from '../lib/productos'
import { crearFiltroDeRepetidos } from '../lib/repetidos'
import type { VentaEnVivo } from '../lib/vivo'

// Sin leer nada en este tiempo la cámara se apaga sola: deja el celu en el mostrador sin gastar batería.
const APAGAR_SIN_USO_MS = 60_000

interface Aviso {
  ok: boolean
  texto: string
  // Cambia en cada lectura para que el aviso vuelva a animarse aunque el texto se repita.
  vez: number
}

// El celu como lector de la caja: lo que escanea se suma a la venta de la tablet.
export function EscanerPage() {
  const [venta, setVenta] = useState<VentaEnVivo | null>(null)
  const [activa, setActiva] = useState(false)
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const [esLecturaNueva] = useState(() => crearFiltroDeRepetidos())
  const ultimaLectura = useRef(0)
  const { estado, cajas, enviar } = useVivo('escaner', (mensaje) => {
    if (mensaje.tipo === 'venta') setVenta(mensaje.venta)
    if (mensaje.tipo === 'cajas' && mensaje.conectadas === 0) setVenta(null)
  })
  usePantallaEncendida(activa)

  const mandar = async (codigo: string) => {
    if (estado !== 'conectada' || cajas === 0 || !enviar({ tipo: 'codigo', codigo })) {
      navigator.vibrate?.([60, 60, 60])
      setAviso((previo) => ({ ok: false, texto: 'No se envió: la caja no está conectada', vez: (previo?.vez ?? 0) + 1 }))
      return
    }
    navigator.vibrate?.(80)
    const producto = await buscarPorCodigo(codigo)
    setAviso((previo) => ({ ok: true, texto: producto?.nombre ?? `Código ${codigo} (no está cargado)`, vez: (previo?.vez ?? 0) + 1 }))
  }

  const { video, error } = useLectorCamara(activa, (codigos) => {
    const ahora = Date.now()
    if (codigos.length > 0) ultimaLectura.current = ahora
    else if (ahora - ultimaLectura.current > APAGAR_SIN_USO_MS) setActiva(false)
    for (const codigo of codigos) if (esLecturaNueva(codigo, ahora)) void mandar(codigo)
  })

  const prender = () => {
    ultimaLectura.current = Date.now()
    setActiva(true)
  }

  const lineas = venta?.items.toReversed() ?? []

  return (
    <div className="flex h-full flex-col gap-4 bg-fondo px-5 pt-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-tinta">
      <header className="flex items-center gap-2.5">
        <Link to="/" aria-label="Volver al inicio" className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[9px] bg-lavanda font-extrabold text-fondo">
          K
        </Link>
        <h1 className="flex-1 text-[22px] font-extrabold tracking-tight">Escáner</h1>
        <EstadoSala estado={estado} cajas={cajas} />
      </header>

      {!camaraDisponible ? (
        <p className="rounded-[22px] bg-lavanda/12 px-5 py-8 text-lavanda">Este navegador no puede leer códigos con la cámara. Usá Chrome en Android.</p>
      ) : activa ? (
        <div className="flex flex-col gap-2">
          <div className="relative">
            <VisorCamara video={video} error={error} trazo="text-lavanda" />
            {aviso?.ok && <span key={aviso.vez} aria-hidden="true" className="pointer-events-none absolute inset-0 animate-destello rounded-[22px] bg-acento opacity-0" />}
          </div>
          <button onClick={() => setActiva(false)} className="h-10 self-center rounded-full px-4 text-sm font-semibold text-tenue hover:bg-elevado hover:text-tinta">
            Apagar la cámara
          </button>
        </div>
      ) : (
        <button onClick={prender} aria-label="Escanear un código" className="relative flex h-[42vh] max-h-[330px] min-h-56 shrink-0 items-end justify-center overflow-hidden rounded-[22px] bg-lateral pb-5">
          <MarcoEscaneo trazo="text-lavanda" />
          <span className="relative rounded-full bg-tinta/10 px-[18px] py-2.5 font-bold">Tocá para escanear</span>
        </button>
      )}

      {aviso && (
        <div
          key={aviso.vez}
          role="status"
          className={`flex items-center gap-3 rounded-2xl px-3.5 py-3 ${aviso.ok ? 'animate-entra bg-acento text-fondo' : 'animate-sacude bg-error/12 text-error'}`}
        >
          {aviso.ok && (
            <span className="flex h-[34px] w-[34px] shrink-0 animate-pop items-center justify-center rounded-full bg-fondo text-acento">
              <IconoTilde tamano={18} />
            </span>
          )}
          <span className="flex min-w-0 flex-1 flex-col">
            {aviso.ok && <span className="text-xs font-semibold opacity-70">Enviado</span>}
            <span className="truncate font-bold">{aviso.texto}</span>
          </span>
        </div>
      )}

      <section className="flex min-h-0 flex-1 flex-col gap-2.5">
        <div className="flex justify-between text-xs text-tenue">
          <h2>Venta en la caja</h2>
          {lineas.length > 0 && (
            <span>
              {lineas.length} {lineas.length === 1 ? 'producto' : 'productos'}
            </span>
          )}
        </div>
        {lineas.length > 0 ? (
          <ul className="flex min-h-0 flex-col gap-2.5 overflow-y-auto">
            {/* Lo último escaneado arriba: es lo que se quiere confirmar. */}
            {lineas.map((linea) => (
              <li key={linea.id} className="flex animate-entra items-center gap-3">
                <span className={`h-[26px] w-1.5 shrink-0 rounded-[3px] ${datosCategoria(linea.categoria)?.color ?? 'bg-elevado'}`} />
                <span className="w-12 shrink-0 text-[13px] text-tenue">{linea.cantidad}</span>
                <span className="min-w-0 flex-1 truncate text-[15px]">{linea.nombre}</span>
                <span className="w-20 shrink-0 text-right text-[15px] font-semibold">{formatearPesosCorto(linea.subtotal)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-apagado">Todavía no hay productos.</p>
        )}
      </section>

      <div className="flex items-end justify-between gap-3">
        <span className="pb-1.5 text-[13px] text-tenue">Total en la caja</span>
        <span key={venta?.total ?? 0} className="origin-bottom-right animate-pulso text-[40px] leading-none font-extrabold tracking-tight">
          {formatearPesosCorto(venta?.total ?? 0)}
        </span>
      </div>
    </div>
  )
}
