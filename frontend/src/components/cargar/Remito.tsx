import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router'
import { useConCodigo } from '../../hooks/useConCodigo'
import { useEscaner } from '../../hooks/useEscaner'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { formatearCantidad } from '../../lib/cantidad'
import { db } from '../../lib/db'
import { centavosATexto, formatearPesosCorto } from '../../lib/dinero'
import { accionChica, escalon, letraQueEntra, rotulo } from '../../lib/estilos'
import type { Producto } from '../../lib/modelos'
import { buscarPorCodigo, guardarProducto, moverStock, tieneStockBajo } from '../../lib/productos'
import { leerLinea, nuevaLinea, totalRemito, type LineaRemito } from '../../lib/remito'
import { normalizar, pareceCodigoDeBarras } from '../../lib/texto'
import { InputPesos } from '../Campos'
import { IconoTilde } from '../Iconos'

export function Remito() {
  const [lineas, setLineas] = useState<LineaRemito[]>([])
  const [busqueda, setBusqueda] = useState('')
  const [aviso, setAviso] = useState<string | null>(null)
  const [cargados, setCargados] = useState<number | null>(null)
  const [guardando, setGuardando] = useState(false)
  const { conCodigo, modalCodigo } = useConCodigo()
  const enPc = useMediaQuery('(min-width: 1024px)')
  const productos = useLiveQuery(() => db.productos.filter((p) => p.activo && !p.precio_libre).toArray(), []) ?? []

  const texto = normalizar(busqueda)
  const coincidencias = texto && !pareceCodigoDeBarras(busqueda) ? productos.filter((p) => normalizar(p.nombre).includes(texto)).slice(0, 6) : []
  const leidas = lineas.map(leerLinea)
  const total = totalRemito(lineas)
  const cambianPrecios = leidas.some((l) => l.cambiaPrecio)
  const listo = lineas.length > 0 && leidas.every((l) => l.valida)

  // Si ya estaba en el remito suma uno: escanear dos veces la misma caja es lo normal.
  const agregar = (producto: Producto) => {
    setBusqueda('')
    setAviso(null)
    // Con la función: dos escaneos seguidos llegan antes de que se vuelva a dibujar.
    setLineas((actuales) => {
      const linea = actuales.find((l) => l.producto.id === producto.id)
      if (!linea) return [nuevaLinea(producto), ...actuales]
      const cantidad = leerLinea(linea).cantidad
      const sumada = producto.unidad === 'unidad' && cantidad !== null ? String(cantidad + 1) : linea.cantidad
      return actuales.map((l) => (l === linea ? { ...l, cantidad: sumada } : l))
    })
  }

  const porCodigo = async (codigo: string) => {
    const producto = await buscarPorCodigo(codigo)
    if (producto) agregar(producto)
    else {
      setBusqueda('')
      setAviso(`El código ${codigo} no está cargado. Cargalo en Stock y volvé.`)
    }
  }

  useEscaner(porCodigo, !guardando)

  const alPresionar = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    if (pareceCodigoDeBarras(busqueda)) void porCodigo(busqueda.trim())
    else if (coincidencias.length === 1) agregar(coincidencias[0])
  }

  const cambiar = (indice: number, cambios: Partial<LineaRemito>) => setLineas(lineas.map((l, i) => (i === indice ? { ...l, ...cambios } : l)))

  const cargar = async () => {
    setGuardando(true)
    for (const [i, linea] of lineas.entries()) {
      const { cantidad, costo, precio, cambiaCosto, cambiaPrecio } = leidas[i]
      // Se relee: el producto pudo cambiar (una venta, otro dispositivo) mientras se armaba el remito.
      const actual = await db.productos.get(linea.producto.id)
      if (!actual || cantidad === null || precio === null) continue
      if (cambiaCosto || cambiaPrecio) {
        const { id, stock: _stock, ...datos } = actual
        await guardarProducto(id, { ...datos, costo, precio_venta: precio })
      }
      await moverStock((await db.productos.get(actual.id))!, 'compra', cantidad)
    }
    setGuardando(false)
    setCargados(lineas.length)
    setLineas([])
  }

  const confirmar = () => {
    if (!listo) return
    if (cambianPrecios) conCodigo({ titulo: 'Cambiar precios', detalle: 'El remito cambia el precio de venta de algunos productos.', accion: () => void cargar() })
    else void cargar()
  }

  if (cargados !== null) return <Cargado cantidad={cargados} alSeguir={() => setCargados(null)} />

  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:items-start lg:gap-12">
      <div className="flex flex-col gap-6 lg:sticky lg:top-0">
        <p className="text-sm text-tenue">Escaneá o buscá lo que llegó, poné cuánto entró y, si cambió, el costo. Suma al stock.</p>

        <div className="relative">
          <input
            type="search"
            autoFocus
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            onKeyDown={alPresionar}
            placeholder="¿Qué llegó?"
            aria-label="Buscar producto o escanear un código"
            className="w-full border-b-2 border-linea bg-transparent pb-1 font-display text-[36px] leading-tight outline-none placeholder:text-apagado focus:border-tinta md:text-[44px]"
          />
          {coincidencias.length > 0 && (
            <ul className="absolute inset-x-0 top-full z-10 mt-1 rounded-xl bg-elevado py-1 shadow-xl shadow-black/50">
              {coincidencias.map((producto) => (
                <li key={producto.id}>
                  <button type="button" onClick={() => agregar(producto)} className="flex min-h-11 w-full items-baseline gap-2.5 px-4 py-2 text-left hover:text-acento">
                    <span className="min-w-0 shrink break-words">{producto.nombre}</span>
                    <span aria-hidden="true" className="puntos" />
                    <span className="shrink-0 font-mono text-sm text-tenue">quedan {formatearCantidad(producto.stock, producto.unidad)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {aviso && <p className="-mt-3 animate-sacude text-sm text-error">{aviso}</p>}
        {enPc && <ParaReponer productos={productos} enRemito={new Set(lineas.map((l) => l.producto.id))} alAgregar={agregar} />}
      </div>

      {(lineas.length > 0 || enPc) && (
        <div className="flex flex-col">
          <section aria-label="Remito" className="@container papel flex -rotate-[0.6deg] flex-col px-5 pt-5 pb-16 md:px-7">
            <h2 className="text-center font-mono text-[13px] font-semibold tracking-[0.12em]">REMITO</h2>
            <div className="mt-3 hidden grid-cols-[1fr_72px_120px_120px_32px] gap-3 border-b-2 border-dashed border-linea pb-1.5 font-mono text-[11px] tracking-[0.08em] text-tenue @xl:grid">
              <span>PRODUCTO</span>
              <span>ENTRARON</span>
              <span>COSTO C/U</span>
              <span>PRECIO</span>
            </div>
            {lineas.length === 0 && <p className="py-16 text-center text-sm text-tenue">Escaneá o buscá lo que llegó y aparece acá.</p>}
            <ul className="flex flex-col">
              {lineas.map((linea, i) => (
                <FilaRemito
                  key={linea.producto.id}
                  linea={linea}
                  leida={leidas[i]}
                  alCambiar={(cambios) => cambiar(i, cambios)}
                  alSacar={() => setLineas(lineas.filter((_, j) => j !== i))}
                />
              ))}
            </ul>
            <p className="@container mt-3 flex items-baseline justify-between gap-3 border-t-2 border-dashed border-linea pt-3 font-mono">
              <span className="shrink-0 text-[13px] font-semibold tracking-[0.1em]">TOTAL</span>
              <span key={total} style={letraQueEntra(formatearPesosCorto(total), 40, '70cqi')} className="origin-right animate-pulso font-display leading-none whitespace-nowrap">
                {formatearPesosCorto(total)}
              </span>
            </p>
          </section>
          <div className="flex justify-end pr-2">
            <button type="button" onClick={confirmar} disabled={!listo || guardando} className="sello -mt-14 h-[124px] w-[124px]">
              <span className="font-display text-[28px] leading-none italic">{guardando ? 'Cargando' : 'Cargar'}</span>{' '}
              <span className="mt-1 font-mono text-[10px] font-semibold tracking-[0.08em]">
                {lineas.length} {lineas.length === 1 ? 'PRODUCTO' : 'PRODUCTOS'}
              </span>
            </button>
          </div>
        </div>
      )}
      {modalCodigo}
    </div>
  )
}

interface FilaRemitoProps {
  linea: LineaRemito
  leida: ReturnType<typeof leerLinea>
  alCambiar: (cambios: Partial<LineaRemito>) => void
  alSacar: () => void
}

function FilaRemito({ linea, leida, alCambiar, alSacar }: FilaRemitoProps) {
  const { producto } = linea
  const textoPrecio = linea.precio ?? centavosATexto(leida.precio)
  const cantidadMala = leida.cantidad === null || leida.cantidad <= 0

  return (
    <li className="grid animate-entra grid-cols-[1fr_32px] items-start gap-x-3 gap-y-2 border-b border-dotted border-linea py-3 @xl:grid-cols-[1fr_72px_120px_120px_32px] @xl:items-center">
      <div className="col-start-1 row-start-1 min-w-0">
        <p className="font-semibold break-words">{producto.nombre}</p>
        <p className="font-mono text-xs text-tenue">quedan {formatearCantidad(producto.stock, producto.unidad)}</p>
      </div>
      <button type="button" onClick={alSacar} aria-label={`Sacar ${producto.nombre}`} className="col-start-2 row-start-1 flex h-8 w-8 items-center justify-center rounded-full text-lg text-tenue hover:bg-elevado hover:text-tinta @xl:col-start-5">
        ×
      </button>
      <div className="col-span-2 grid grid-cols-3 gap-3 @xl:col-span-3 @xl:col-start-2 @xl:row-start-1">
        <label className="flex flex-col">
          <span className="font-mono text-[10px] tracking-[0.08em] text-tenue @xl:sr-only">ENTRARON</span>
          <input
            value={linea.cantidad}
            onChange={(e) => alCambiar({ cantidad: e.target.value })}
            inputMode={producto.unidad === 'kg' ? 'decimal' : 'numeric'}
            aria-label={`Cuántos entraron de ${producto.nombre}`}
            className={`w-full border-b-2 bg-transparent py-1.5 font-mono outline-none focus:border-acento ${cantidadMala ? 'border-error' : 'border-linea'}`}
          />
        </label>
        <label className="flex flex-col">
          <span className="font-mono text-[10px] tracking-[0.08em] text-tenue @xl:sr-only">COSTO C/U</span>
          <InputPesos
            valor={linea.costo}
            alCambiar={(costo) => alCambiar({ costo, precio: null })}
            error={!leida.valida && leida.costo === null && linea.costo.trim() !== ''}
            placeholder="sin cargar"
            aria-label={`Costo de ${producto.nombre}`}
            className="py-1.5 font-mono"
          />
        </label>
        <label className="flex flex-col">
          <span className="font-mono text-[10px] tracking-[0.08em] text-tenue @xl:sr-only">PRECIO</span>
          {leida.cambiaCosto || linea.precio !== null ? (
            <InputPesos
              valor={textoPrecio}
              alCambiar={(precio) => alCambiar({ precio })}
              error={leida.precio === null || leida.precio <= 0}
              aria-label={`Precio nuevo de ${producto.nombre}`}
              className="py-1.5 font-mono"
            />
          ) : (
            <span className="py-2 font-mono text-tenue">{formatearPesosCorto(producto.precio_venta)}</span>
          )}
          {leida.cambiaPrecio && <span className="text-xs text-tenue">antes {formatearPesosCorto(producto.precio_venta)}</span>}
        </label>
      </div>
    </li>
  )
}

// Lo que está por acabarse, para sumarlo al remito sin buscarlo.
function ParaReponer({ productos, enRemito, alAgregar }: { productos: Producto[]; enRemito: Set<string>; alAgregar: (producto: Producto) => void }) {
  const bajos = productos.filter(tieneStockBajo).sort((a, b) => a.stock - b.stock)
  return (
    <section aria-label="Para reponer" className="flex flex-col gap-1">
      <h2 className={`${rotulo} text-tenue`}>
        Para reponer <span className="text-apagado">{bajos.length}</span>
      </h2>
      {bajos.length === 0 ? (
        <p className="text-sm text-apagado">Nada con stock bajo.</p>
      ) : (
        <ul className="flex flex-col">
          {bajos.slice(0, 12).map((producto, indice) => (
            <li key={producto.id} style={escalon(indice)} className="animate-sube">
              <button
                type="button"
                onClick={() => alAgregar(producto)}
                className={`flex min-h-10 w-full items-baseline gap-2.5 py-1.5 text-left hover:text-acento ${enRemito.has(producto.id) ? 'text-acento' : ''}`}
              >
                <span className="min-w-0 shrink truncate">{producto.nombre}</span>
                <span aria-hidden="true" className="puntos" />
                <span className={`shrink-0 font-mono text-sm ${producto.stock <= 0 ? 'text-error' : 'text-tenue'}`}>
                  {producto.stock <= 0 ? 'sin stock' : `quedan ${formatearCantidad(producto.stock, producto.unidad)}`}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Cargado({ cantidad, alSeguir }: { cantidad: number; alSeguir: () => void }) {
  return (
    <div className="flex animate-sube flex-col items-center gap-3 py-12 text-center">
      <span className="flex h-14 w-14 animate-pop items-center justify-center rounded-full bg-ok text-lateral">
        <IconoTilde tamano={28} />
      </span>
      <p className="font-display text-[40px] leading-tight">{cantidad === 1 ? 'Entró 1 producto' : `Entraron ${cantidad} productos`}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-x-8">
        <Link to="/inventario" className={accionChica}>
          ← Volver a Stock
        </Link>
        <button type="button" onClick={alSeguir} className={accionChica}>
          Cargar otro remito
        </button>
      </div>
    </div>
  )
}
