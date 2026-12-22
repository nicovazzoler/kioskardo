import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router'
import { EscanerCamara } from '../components/EscanerCamara'
import { IconoEscanear, IconoLista } from '../components/Iconos'
import { FormularioProducto } from '../components/inventario/FormularioProducto'
import { ListaVirtual } from '../components/ListaVirtual'
import { useEscaner } from '../hooks/useEscaner'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { camaraDisponible } from '../lib/camara'
import { formatearCantidad } from '../lib/cantidad'
import { CATEGORIAS } from '../lib/categorias'
import { db } from '../lib/db'
import { formatearPesosCorto } from '../lib/dinero'
import { accionChica, claseChip, escalon, letraQueEntra, rotulo } from '../lib/estilos'
import type { Categoria, Producto } from '../lib/modelos'
import { buscarPorCodigo } from '../lib/productos'
import { normalizar, pareceCodigoDeBarras } from '../lib/texto'

type Filtro = 'todos' | 'stock-bajo' | 'sin-codigo' | 'inactivos'
type Formulario = { modo: 'nuevo'; codigo?: string } | { modo: 'editar'; id: string }

const FILTROS: { valor: Filtro; nombre: string; cumple: (p: Producto) => boolean }[] = [
  { valor: 'todos', nombre: 'Todos', cumple: (p) => p.activo },
  { valor: 'stock-bajo', nombre: 'Stock bajo', cumple: (p) => p.activo && tieneStockBajo(p) },
  { valor: 'sin-codigo', nombre: 'Sin código', cumple: (p) => p.activo && !p.codigo_barras },
  { valor: 'inactivos', nombre: 'Inactivos', cumple: (p) => !p.activo },
]

function tieneStockBajo(producto: Producto) {
  if (producto.precio_libre) return false
  return producto.stock <= 0 || producto.stock <= producto.stock_minimo
}

export function InventarioPage() {
  const productos = useLiveQuery(() => db.productos.orderBy('nombre').toArray(), [])
  const [busqueda, setBusqueda] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [categoria, setCategoria] = useState<Categoria | null>(null)
  const [formulario, setFormulario] = useState<Formulario | null>(null)
  const [camara, setCamara] = useState(false)
  const conPanel = useMediaQuery('(min-width: 1024px)')
  const seccion = useRef<HTMLElement>(null)

  const termino = normalizar(busqueda)
  const visibles = useMemo(() => {
    const todos = productos ?? []
    // Buscando, se recorre todo el catálogo: ni el filtro ni la categoría limitan la búsqueda.
    if (termino) return todos.filter((p) => normalizar(p.nombre).includes(termino) || p.codigo_barras?.includes(termino))
    const cumple = FILTROS.find((f) => f.valor === filtro)!.cumple
    return todos.filter((p) => cumple(p) && (categoria === null || p.categoria === categoria))
  }, [productos, termino, filtro, categoria])

  const cuantos = (f: (typeof FILTROS)[number]) => (productos ?? []).filter(f.cumple).length

  // Escaneo desde cualquier lado: si el código existe se edita, si no se da de alta.
  const procesarCodigo = async (codigo: string) => {
    const producto = await buscarPorCodigo(codigo)
    setBusqueda('')
    setFormulario(producto ? { modo: 'editar', id: producto.id } : { modo: 'nuevo', codigo })
  }

  // Con el panel al costado se puede seguir escaneando para pasar de un producto a otro.
  useEscaner(procesarCodigo, !camara && (conPanel || formulario === null))

  const alPresionarEnBusqueda = (evento: KeyboardEvent<HTMLInputElement>) => {
    if (evento.key !== 'Enter') return
    if (pareceCodigoDeBarras(busqueda)) void procesarCodigo(busqueda.trim())
    else if (visibles.length === 1) setFormulario({ modo: 'editar', id: visibles[0].id })
  }

  const editando = formulario?.modo === 'editar' ? formulario.id : null
  const formularioAbierto = formulario && (
    <FormularioProducto
      comoPanel={conPanel}
      productoId={formulario.modo === 'editar' ? formulario.id : undefined}
      codigoInicial={formulario.modo === 'nuevo' ? formulario.codigo : undefined}
      alCerrar={() => setFormulario(null)}
      alEditarOtro={(otro) => setFormulario({ modo: 'editar', id: otro.id })}
    />
  )

  return (
    <div className="flex h-full">
      <section ref={seccion} className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-5 md:px-8 md:py-7">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-1">
          <h1 className="min-w-0 grow basis-full font-display text-6xl leading-none md:basis-0 md:text-[72px]">
            Stock {productos && <span className="font-display text-3xl text-tenue italic">{cuantos(FILTROS[0])} productos</span>}
          </h1>
          {camaraDisponible && (
            <button onClick={() => setCamara(true)} className={accionChica}>
              <IconoEscanear tamano={16} />
              Escanear
            </button>
          )}
          <Link to="/inventario/cargar" className={accionChica}>
            <IconoLista tamano={16} />
            Cargar stock
          </Link>
          <button onClick={() => setFormulario({ modo: 'nuevo' })} className={accionChica}>
            + Producto nuevo
          </button>
        </div>

        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          onKeyDown={alPresionarEnBusqueda}
          placeholder="Buscá por nombre o código"
          aria-label="Buscar producto en todo el catálogo"
          className="w-full shrink-0 border-b-2 border-linea bg-transparent pb-1 font-display text-[34px] text-tinta outline-none placeholder:text-apagado focus:border-tinta md:text-[40px]"
        />

        {!termino && (
          <div className="-mx-4 flex shrink-0 gap-x-6 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
            {FILTROS.map((f) => {
              const elegido = filtro === f.valor
              const alerta = f.valor === 'stock-bajo' && cuantos(f) > 0
              return (
                <button key={f.valor} onClick={() => setFiltro(f.valor)} aria-pressed={elegido} className={claseChip(elegido)}>
                  {f.nombre}
                  <sup className={`font-mono text-[11px] not-italic ${alerta ? 'text-acento' : 'text-tenue'}`}>{cuantos(f)}</sup>
                </button>
              )
            })}
            <span aria-hidden="true" className="self-center text-linea">·</span>
            {CATEGORIAS.map((c) => {
              const elegida = categoria === c.valor
              return (
                <button key={c.valor} onClick={() => setCategoria(elegida ? null : c.valor)} aria-pressed={elegida} className={`${claseChip(elegida)} text-lg!`}>
                  {c.nombre}
                </button>
              )
            })}
          </div>
        )}

        {productos === undefined ? null : visibles.length === 0 ? (
          <ListaVacia
            hayProductos={productos.length > 0}
            busqueda={busqueda}
            alCrear={() => setFormulario({ modo: 'nuevo', codigo: pareceCodigoDeBarras(busqueda) ? busqueda.trim() : undefined })}
          />
        ) : (
          <div>
            <div className={`${rotulo} hidden grid-cols-[minmax(0,1fr)_140px_64px_96px_56px] gap-3.5 px-2 pb-1 text-tenue md:grid`}>
              <span>Producto</span>
              <span>Código</span>
              <span className="text-right">Quedan</span>
              <span className="text-right">Precio</span>
              <span className="text-right">Margen</span>
            </div>
            <ListaVirtual
              elementos={visibles}
              contenedor={seccion}
              clave={(producto) => producto.id}
              alturaEstimada={48}
              renderizar={(producto, indice, entrando) => (
                <FilaProducto
                  producto={producto}
                  animada={entrando && indice < 20}
                  indice={indice}
                  elegido={producto.id === editando}
                  alElegir={() => setFormulario({ modo: 'editar', id: producto.id })}
                />
              )}
            />
          </div>
        )}
      </section>

      {conPanel && (
        <aside className="w-[400px] shrink-0 overflow-y-auto px-7 pt-7 pb-6">
          {formularioAbierto ?? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-tenue">
              <p className="font-display text-3xl text-tinta-suave italic">Elegí un producto</p>
              <p className="text-sm">Tocalo en la lista o escaneá su código para editarlo y cargar stock.</p>
            </div>
          )}
        </aside>
      )}
      {!conPanel && formularioAbierto}

      {camara && (
        <EscanerCamara
          alCerrar={() => setCamara(false)}
          alDetectar={(codigo) => {
            setCamara(false)
            void procesarCodigo(codigo)
          }}
        />
      )}
    </div>
  )
}

function FilaProducto({ producto, animada, indice, elegido, alElegir }: { producto: Producto; animada: boolean; indice: number; elegido: boolean; alElegir: () => void }) {
  const bajo = tieneStockBajo(producto)
  const margen = producto.costo && !producto.precio_libre ? Math.round(((producto.precio_venta - producto.costo) / producto.costo) * 100) : null

  return (
    <button
      onClick={alElegir}
      aria-current={elegido}
      style={animada ? escalon(indice) : undefined}
      className={`grid min-h-12 w-full grid-cols-[minmax(0,1fr)_auto_auto] items-baseline gap-3.5 rounded-lg px-2 py-2 text-left transition hover:bg-tarjeta md:grid-cols-[minmax(0,1fr)_140px_64px_96px_56px] ${
        elegido ? 'text-acento' : ''
      } ${producto.activo ? '' : 'opacity-50'} ${animada ? 'animate-sube' : ''}`}
    >
      <span className="flex min-w-0 items-baseline gap-2.5">
        <span className={`min-w-0 break-words ${elegido ? 'font-display text-xl italic' : ''}`}>{producto.nombre}</span>
        <span aria-hidden="true" className="puntos" />
      </span>
      <span className={`hidden truncate font-mono text-xs md:block ${producto.codigo_barras ? 'text-tenue' : 'text-apagado'}`}>{producto.codigo_barras ?? 'sin código'}</span>
      <span className={`text-right font-mono text-sm ${bajo ? 'text-acento' : ''}`}>{producto.precio_libre ? '—' : formatearCantidad(producto.stock, producto.unidad)}</span>
      <span style={letraQueEntra(formatearPesosCorto(producto.precio_venta), 14, '96px', 0.6)} className="text-right font-mono whitespace-nowrap">
        {producto.precio_libre ? <span className="text-tenue">libre</span> : formatearPesosCorto(producto.precio_venta)}
        {producto.unidad === 'kg' && !producto.precio_libre && <span className="text-xs text-tenue">/kg</span>}
      </span>
      <span className="hidden text-right font-mono text-xs text-tenue md:block">{margen === null ? '—' : `${margen}%`}</span>
    </button>
  )
}

function ListaVacia({ hayProductos, busqueda, alCrear }: { hayProductos: boolean; busqueda: string; alCrear: () => void }) {
  return (
    <div className="animate-sube py-10 text-center text-tenue">
      {hayProductos ? (
        <>
          <p>No hay productos que coincidan.</p>
          {busqueda && (
            <button onClick={alCrear} className={`${accionChica} mt-2`}>
              Crear {pareceCodigoDeBarras(busqueda) ? `producto con código ${busqueda.trim()}` : 'producto nuevo'}
            </button>
          )}
        </>
      ) : (
        <>
          <p className="font-display text-3xl text-tinta-suave italic">Todavía no hay productos cargados.</p>
          <p className="mt-1">Escaneá un código con la pistola o tocá “Nuevo producto” para empezar.</p>
        </>
      )}
    </div>
  )
}
