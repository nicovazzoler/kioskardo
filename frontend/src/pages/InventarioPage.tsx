import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router'
import { EscanerCamara } from '../components/EscanerCamara'
import { IconoBuscar, IconoEscanear, IconoLista } from '../components/Iconos'
import { FormularioProducto } from '../components/inventario/FormularioProducto'
import { useEscaner } from '../hooks/useEscaner'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { camaraDisponible } from '../lib/camara'
import { formatearCantidad } from '../lib/cantidad'
import { CATEGORIAS, datosCategoria } from '../lib/categorias'
import { db } from '../lib/db'
import { formatearPesosCorto } from '../lib/dinero'
import { botonPrimario, claseChip } from '../lib/estilos'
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
      <section className="flex min-w-0 flex-1 flex-col gap-3.5 overflow-y-auto px-4 py-5 md:px-7 md:py-6">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex min-w-0 grow basis-full items-baseline gap-3 md:basis-0">
            <h1 className="text-[26px] font-extrabold tracking-tight">Inventario</h1>
            {productos && <span className="text-sm text-tenue">{cuantos(FILTROS[0])} productos</span>}
          </div>
          {camaraDisponible && (
            <button onClick={() => setCamara(true)} className="flex h-[42px] items-center gap-2 rounded-full border border-borde px-4 text-sm font-semibold hover:bg-tarjeta">
              <IconoEscanear tamano={16} />
              Escanear
            </button>
          )}
          <Link to="/inventario/lista" className="flex h-[42px] items-center gap-2 rounded-full border border-borde px-4 text-sm font-semibold hover:bg-tarjeta">
            <IconoLista tamano={16} />
            Lista del proveedor
          </Link>
          <button onClick={() => setFormulario({ modo: 'nuevo' })} className={`${botonPrimario} h-[42px] px-[18px] text-sm`}>
            Nuevo producto
          </button>
        </div>

        <label className="flex h-[46px] shrink-0 items-center gap-2.5 rounded-xl bg-tarjeta px-4 text-tenue ring-1 ring-transparent ring-inset focus-within:ring-acento">
          <IconoBuscar tamano={18} />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            onKeyDown={alPresionarEnBusqueda}
            placeholder="Buscá por nombre o código, en todo el catálogo"
            aria-label="Buscar producto"
            className="min-w-0 flex-1 bg-transparent text-[15px] text-tinta outline-none placeholder:text-apagado"
          />
        </label>

        {!termino && (
          <div className="-mx-4 flex shrink-0 gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
            {FILTROS.map((f) => {
              const elegido = filtro === f.valor
              const alerta = f.valor === 'stock-bajo' && cuantos(f) > 0
              return (
                <button key={f.valor} onClick={() => setFiltro(f.valor)} aria-pressed={elegido} className={claseChip(elegido)}>
                  {f.nombre}
                  <span className={`font-bold ${elegido ? '' : alerta ? 'text-damasco' : 'text-apagado'}`}>{cuantos(f)}</span>
                </button>
              )
            })}
            <span className="w-2 shrink-0" />
            {CATEGORIAS.map((c) => {
              const elegida = categoria === c.valor
              return (
                <button
                  key={c.valor}
                  onClick={() => setCategoria(elegida ? null : c.valor)}
                  aria-pressed={elegida}
                  className={`h-9 shrink-0 rounded-full px-3 text-xs font-semibold transition ${elegida ? `${c.color} text-fondo` : `${c.suave} ${c.texto}`}`}
                >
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
            <div className="hidden grid-cols-[minmax(0,1fr)_150px_96px_70px] gap-3.5 px-3.5 pb-2 text-xs text-apagado md:grid">
              <span>Producto</span>
              <span>Stock</span>
              <span className="text-right">Precio</span>
              <span className="text-right">Margen</span>
            </div>
            <ul className="flex flex-col gap-1">
              {visibles.map((producto, indice) => (
                <FilaProducto
                  key={producto.id}
                  producto={producto}
                  indice={indice}
                  elegido={producto.id === editando}
                  alElegir={() => setFormulario({ modo: 'editar', id: producto.id })}
                />
              ))}
            </ul>
          </div>
        )}
      </section>

      {conPanel && (
        <aside className="w-[360px] shrink-0 overflow-y-auto bg-panel p-6">
          {formularioAbierto ?? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-tenue">
              <p className="text-xl font-extrabold tracking-tight text-tinta-suave">Elegí un producto</p>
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

function FilaProducto({ producto, indice, elegido, alElegir }: { producto: Producto; indice: number; elegido: boolean; alElegir: () => void }) {
  const categoria = datosCategoria(producto.categoria)
  const bajo = tieneStockBajo(producto)
  const margen = producto.costo && !producto.precio_libre ? Math.round(((producto.precio_venta - producto.costo) / producto.costo) * 100) : null
  // La barra se llena al doble del mínimo: por debajo de la mitad ya está en zona de reponer.
  const lleno = producto.stock_minimo > 0 ? Math.min(100, Math.max(0, Math.round((producto.stock / (producto.stock_minimo * 2)) * 100))) : 100

  return (
    <li className={indice < 20 ? 'animate-sube' : undefined} style={indice < 20 ? { animationDelay: `${indice * 30}ms` } : undefined}>
      <button
        onClick={alElegir}
        aria-current={elegido}
        className={`grid min-h-[54px] w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3.5 rounded-xl px-3.5 py-2 text-left transition md:grid-cols-[minmax(0,1fr)_150px_96px_70px] ${
          elegido ? (categoria?.suave ?? 'bg-tarjeta') : 'hover:bg-tarjeta'
        } ${producto.activo ? '' : 'opacity-50'}`}
      >
        <span className="flex min-w-0 items-center gap-3">
          <span className={`h-[30px] w-1 shrink-0 rounded-full ${categoria ? categoria.color : 'bg-borde'}`} title={categoria?.nombre ?? 'Sin categoría'} />
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-semibold">{producto.nombre}</span>
            <span className="block truncate font-mono text-xs text-apagado">{producto.codigo_barras ?? 'sin código'}</span>
          </span>
        </span>
        {producto.precio_libre ? (
          <span className="text-sm text-apagado">—</span>
        ) : (
          <span className="flex flex-col gap-1.5 text-right md:text-left">
            <span className={`text-sm font-semibold ${bajo ? 'text-damasco' : ''}`}>
              {formatearCantidad(producto.stock, producto.unidad)}
              {bajo && <span className="hidden md:inline"> · reponer</span>}
            </span>
            <span className="hidden h-1 overflow-hidden rounded-full bg-linea md:block">
              <span className={`block h-full rounded-full ${bajo ? 'bg-damasco' : (categoria?.color ?? 'bg-tenue')}`} style={{ width: `${lleno}%` }} />
            </span>
          </span>
        )}
        <span className="text-right text-[15px] font-semibold">
          {producto.precio_libre ? (
            <span className="text-sm font-normal text-tenue">Precio libre</span>
          ) : (
            <>
              {formatearPesosCorto(producto.precio_venta)}
              {producto.unidad === 'kg' && <span className="text-xs font-normal text-tenue"> /kg</span>}
            </>
          )}
        </span>
        <span className="hidden text-right md:block">
          {margen === null ? (
            <span className="text-sm text-apagado">—</span>
          ) : (
            <span className="inline-block rounded-full bg-elevado px-2 py-[3px] text-xs font-bold text-tinta-suave">{margen}%</span>
          )}
        </span>
      </button>
    </li>
  )
}

function ListaVacia({ hayProductos, busqueda, alCrear }: { hayProductos: boolean; busqueda: string; alCrear: () => void }) {
  return (
    <div className="animate-sube rounded-[20px] bg-tarjeta px-6 py-10 text-center text-tenue">
      {hayProductos ? (
        <>
          <p>No hay productos que coincidan.</p>
          {busqueda && (
            <button onClick={alCrear} className="mt-4 h-10 rounded-full bg-elevado px-4 text-sm font-semibold text-tinta hover:bg-borde">
              Crear {pareceCodigoDeBarras(busqueda) ? `producto con código ${busqueda.trim()}` : 'producto nuevo'}
            </button>
          )}
        </>
      ) : (
        <>
          <p className="text-lg font-extrabold text-tinta-suave">Todavía no hay productos cargados.</p>
          <p className="mt-1">Escaneá un código con la pistola o tocá “Nuevo producto” para empezar.</p>
        </>
      )}
    </div>
  )
}
