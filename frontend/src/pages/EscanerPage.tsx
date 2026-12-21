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
import { accionChica, letraQueEntra } from '../lib/estilos'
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
        <Link to="/" aria-label="Volver al inicio" className="flex h-10 w-8 items-center text-xl text-tenue hover:text-tinta">
          ←
        </Link>
        <h1 className="flex-1 font-display text-[34px] leading-none">Escáner</h1>
        <EstadoSala estado={estado} cajas={cajas} />
      </header>

      {!camaraDisponible ? (
        <p className="py-8 text-tenue">Este navegador no puede leer códigos con la cámara. Usá Chrome en Android.</p>
      ) : activa ? (
        <div className="flex flex-col gap-2">
          <div className="relative">
            <VisorCamara video={video} error={error} trazo="text-acento" />
            {aviso?.ok && <span key={aviso.vez} aria-hidden="true" className="pointer-events-none absolute inset-0 animate-destello rounded-[22px] bg-ok opacity-0" />}
          </div>
          <button onClick={() => setActiva(false)} className={`${accionChica} self-center`}>
            Apagar la cámara
          </button>
        </div>
      ) : (
        <button onClick={prender} aria-label="Escanear un código" className="relative flex h-[42vh] max-h-[330px] min-h-56 shrink-0 items-end justify-center overflow-hidden rounded-[22px] border-2 border-dashed border-linea pb-5">
          <MarcoEscaneo trazo="text-acento" />
          <span className="relative font-display text-[26px] italic">Tocá para escanear</span>
        </button>
      )}

      {aviso && (
        <div
          key={aviso.vez}
          role="status"
          className={`flex items-center gap-3 rounded-2xl px-3.5 py-3 ${aviso.ok ? 'animate-entra bg-ok text-lateral' : 'animate-sacude bg-error/12 text-error'}`}
        >
          {aviso.ok && (
            <span className="flex h-[34px] w-[34px] shrink-0 animate-pop items-center justify-center rounded-full bg-fondo text-ok">
              <IconoTilde tamano={18} />
            </span>
          )}
          <span className="flex min-w-0 flex-1 flex-col">
            {aviso.ok && <span className="text-xs font-semibold opacity-70">Enviado</span>}
            <span className="truncate font-bold">{aviso.texto}</span>
          </span>
        </div>
      )}

      <section className="papel flex min-h-0 flex-col gap-2.5 px-5 pt-4 pb-4 font-mono">
        <div className="flex justify-between text-[11px] tracking-[0.08em] text-tenue uppercase">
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
                <span className="min-w-0 flex-1 truncate text-[14px]">{linea.nombre}</span>
                <span className="shrink-0 text-right text-[14px] font-semibold whitespace-nowrap">{formatearPesosCorto(linea.subtotal)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-apagado">Todavía no hay productos.</p>
        )}
        <div className="@container mt-1 flex items-end justify-between gap-3 border-t border-dashed border-linea pt-3">
          <span className="shrink-0 pb-1.5 font-mono text-[11px] tracking-[0.08em] text-tenue uppercase">Total en la caja</span>
          <span
            key={venta?.total ?? 0}
            style={letraQueEntra(formatearPesosCorto(venta?.total ?? 0), 40, '60cqi')}
            className="origin-bottom-right animate-pulso font-display leading-none whitespace-nowrap"
          >
            {formatearPesosCorto(venta?.total ?? 0)}
          </span>
        </div>
      </section>
    </div>
  )
}
