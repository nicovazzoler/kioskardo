import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState, type FormEvent } from 'react'
import { datosCategoria } from '../../lib/categorias'
import { db } from '../../lib/db'
import { centavosATexto, formatearPesosCorto, parsearPesos } from '../../lib/dinero'
import { botonPrimario, botonSecundario, claseInput, claseSegmento } from '../../lib/estilos'
import { hoyArgentina } from '../../lib/fechas'
import type { Producto, Promo, PromoGuardar, PromoProducto, TipoPromo } from '../../lib/modelos'
import { describirRegla, guardarPromo, TIPOS_PROMO } from '../../lib/promos'
import { normalizar } from '../../lib/texto'
import { nuevoId } from '../../lib/uuid'
import { Campo, InputPesos } from '../Campos'
import { IconoBuscar } from '../Iconos'
import { Modal } from '../Modal'

interface Props {
  // Sin promo es un alta.
  promo?: Promo
  alCerrar: () => void
  comoPanel?: boolean
}

export function FormularioPromo({ promo, alCerrar, comoPanel }: Props) {
  const titulo = promo ? 'Editar promo' : 'Nueva promo'
  // key: al pasar de una promo a otra, el formulario arranca limpio con los datos de la nueva.
  const formulario = <Formulario key={promo?.id ?? 'nueva'} promo={promo} alCerrar={alCerrar} />

  if (!comoPanel) {
    return (
      <Modal titulo={titulo} alCerrar={alCerrar}>
        {formulario}
      </Modal>
    )
  }
  return (
    <section aria-label={titulo} key={promo?.id ?? 'nueva'} className="animate-sube">
      <header className="mb-1 flex items-start justify-between gap-3">
        <h2 className="text-2xl leading-tight font-extrabold tracking-tight">{promo?.nombre ?? 'Nueva promo'}</h2>
        <button onClick={alCerrar} aria-label="Cerrar" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-elevado text-lg text-tenue hover:text-tinta">
          ×
        </button>
      </header>
      {formulario}
    </section>
  )
}

interface Campos {
  nombre: string
  tipo: TipoPromo
  lleva: string
  paga: string
  cantidad: string
  precio: string
  porcentaje: string
  hasta: string
  todosLosLocales: boolean
  productos: PromoProducto[]
}

function camposDesde(promo: Promo | undefined): Campos {
  return {
    nombre: promo?.nombre ?? '',
    tipo: promo?.tipo ?? 'lleva_paga',
    lleva: String(promo?.lleva ?? 2),
    paga: String(promo?.paga ?? 1),
    cantidad: String(promo?.cantidad ?? 3),
    precio: centavosATexto(promo?.precio ?? null),
    porcentaje: promo?.porcentaje ? String(promo.porcentaje) : '',
    hasta: promo?.hasta ?? '',
    todosLosLocales: promo?.todos_los_locales ?? false,
    productos: promo?.productos ?? [],
  }
}

function entero(texto: string): number | null {
  return /^\d+$/.test(texto.trim()) ? Number(texto) : null
}

// Las mismas reglas que valida el servidor (PromoGuardar en esquemas.py).
function armarDatos(campos: Campos, activa: boolean): { datos: PromoGuardar; errores: Record<string, string | null> } {
  const { tipo } = campos
  const lleva = tipo === 'lleva_paga' ? entero(campos.lleva) : null
  const paga = tipo === 'lleva_paga' ? entero(campos.paga) : null
  const cantidad = tipo === 'cantidad_precio' ? entero(campos.cantidad) : null
  const precio = tipo === 'cantidad_precio' || tipo === 'combo' ? parsearPesos(campos.precio) : null
  const porcentaje = tipo === 'porcentaje' ? entero(campos.porcentaje) : null
  const unidadesCombo = campos.productos.reduce((total, p) => total + p.cantidad, 0)

  const errores = {
    nombre: campos.nombre.trim() ? null : 'Falta el nombre',
    lleva: tipo === 'lleva_paga' && (lleva === null || lleva < 2) ? 'Mínimo 2' : null,
    paga:
      tipo === 'lleva_paga' && (paga === null || paga < 1 || (lleva !== null && paga >= lleva)) ? 'Menos de lo que lleva' : null,
    cantidad: tipo === 'cantidad_precio' && (cantidad === null || cantidad < 2) ? 'Mínimo 2' : null,
    precio: (tipo === 'cantidad_precio' || tipo === 'combo') && !precio ? 'Falta el precio' : null,
    porcentaje: tipo === 'porcentaje' && (porcentaje === null || porcentaje < 1 || porcentaje > 99) ? 'Entre 1 y 99' : null,
    productos:
      campos.productos.length === 0
        ? 'Elegí al menos un producto'
        : tipo === 'combo' && unidadesCombo < 2
          ? 'Un combo lleva al menos 2 unidades'
          : null,
  }
  const datos: PromoGuardar = {
    nombre: campos.nombre.trim(),
    tipo,
    lleva,
    paga,
    cantidad,
    precio,
    porcentaje,
    hasta: campos.hasta || null,
    activa,
    todos_los_locales: campos.todosLosLocales,
    productos: campos.productos.map((p) => ({ ...p, cantidad: tipo === 'combo' ? p.cantidad : 1 })),
  }
  return { datos, errores }
}

function Formulario({ promo, alCerrar }: { promo?: Promo; alCerrar: () => void }) {
  const [campos, setCampos] = useState(() => camposDesde(promo))
  const [intentoGuardar, setIntentoGuardar] = useState(false)
  const cambiar = <K extends keyof Campos>(campo: K, valor: Campos[K]) => setCampos((actuales) => ({ ...actuales, [campo]: valor }))

  const { datos, errores } = armarDatos(campos, promo?.activa ?? true)
  const error = (campo: keyof typeof errores) => (intentoGuardar ? errores[campo] : null)
  const esValido = Object.values(errores).every((e) => e === null)
  const tipo = TIPOS_PROMO.find((t) => t.valor === campos.tipo)!

  const guardar = async (evento: FormEvent) => {
    evento.preventDefault()
    setIntentoGuardar(true)
    if (!esValido) return
    await guardarPromo(promo?.id ?? nuevoId(), datos)
    alCerrar()
  }

  const cambiarActiva = async () => {
    if (!promo) return
    const { id, ...guardada } = promo
    await guardarPromo(id, { ...guardada, activa: !promo.activa })
    alCerrar()
  }

  return (
    <form onSubmit={guardar} className="mt-6 space-y-4" noValidate>
      <Campo etiqueta="Nombre" error={error('nombre')} ayuda="Así la ven los clientes en la pantalla.">
        <input
          autoFocus={!promo}
          value={campos.nombre}
          onChange={(e) => cambiar('nombre', e.target.value)}
          placeholder="Ej: 2x1 en alfajores"
          className={claseInput(!!error('nombre'))}
        />
      </Campo>

      <Campo etiqueta="Tipo" grupo ayuda={tipo.ejemplo}>
        <div className="flex flex-wrap gap-1.5">
          {TIPOS_PROMO.map((t) => (
            <button
              key={t.valor}
              type="button"
              onClick={() => cambiar('tipo', t.valor)}
              aria-pressed={campos.tipo === t.valor}
              className={`h-8 rounded-full px-3 text-xs font-semibold transition ${
                campos.tipo === t.valor ? 'bg-acento text-fondo' : 'bg-elevado text-tinta-suave hover:text-tinta'
              }`}
            >
              {t.nombre}
            </button>
          ))}
        </div>
      </Campo>

      {campos.tipo === 'lleva_paga' && (
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Lleva" error={error('lleva')}>
            <input value={campos.lleva} onChange={(e) => cambiar('lleva', e.target.value)} inputMode="numeric" className={claseInput(!!error('lleva'))} />
          </Campo>
          <Campo etiqueta="Paga" error={error('paga')}>
            <input value={campos.paga} onChange={(e) => cambiar('paga', e.target.value)} inputMode="numeric" className={claseInput(!!error('paga'))} />
          </Campo>
        </div>
      )}
      {campos.tipo === 'cantidad_precio' && (
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Cantidad" error={error('cantidad')}>
            <input value={campos.cantidad} onChange={(e) => cambiar('cantidad', e.target.value)} inputMode="numeric" className={claseInput(!!error('cantidad'))} />
          </Campo>
          <Campo etiqueta="Por" error={error('precio')}>
            <InputPesos valor={campos.precio} alCambiar={(v) => cambiar('precio', v)} error={!!error('precio')} />
          </Campo>
        </div>
      )}
      {campos.tipo === 'porcentaje' && (
        <Campo etiqueta="Descuento (%)" error={error('porcentaje')}>
          <input value={campos.porcentaje} onChange={(e) => cambiar('porcentaje', e.target.value)} inputMode="numeric" placeholder="20" className={claseInput(!!error('porcentaje'))} />
        </Campo>
      )}
      {campos.tipo === 'combo' && (
        <Campo etiqueta="Precio del combo" error={error('precio')}>
          <InputPesos valor={campos.precio} alCambiar={(v) => cambiar('precio', v)} error={!!error('precio')} />
        </Campo>
      )}

      <ElegirProductos
        elegidos={campos.productos}
        conCantidad={campos.tipo === 'combo'}
        error={error('productos')}
        alCambiar={(productos) => cambiar('productos', productos)}
      />

      <Campo etiqueta="Vale hasta" ayuda="Ese día inclusive. Vacío: no vence.">
        <div className="flex items-center gap-2">
          <input type="date" value={campos.hasta} min={hoyArgentina()} onChange={(e) => cambiar('hasta', e.target.value)} className={claseInput()} />
          {campos.hasta && (
            <button type="button" onClick={() => cambiar('hasta', '')} className={`${botonSecundario} h-11 shrink-0 px-3 text-sm`}>
              Sin fecha
            </button>
          )}
        </div>
      </Campo>

      <Campo
        etiqueta="Se aplica en"
        grupo
        ayuda={campos.todosLosLocales ? 'Se copia a tus otros locales con los mismos productos. Editarla en uno cambia todas.' : undefined}
      >
        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-fondo p-1">
          <button type="button" onClick={() => cambiar('todosLosLocales', false)} aria-pressed={!campos.todosLosLocales} className={claseSegmento(!campos.todosLosLocales)}>
            Este local
          </button>
          <button type="button" onClick={() => cambiar('todosLosLocales', true)} aria-pressed={campos.todosLosLocales} className={claseSegmento(campos.todosLosLocales)}>
            Todos mis locales
          </button>
        </div>
      </Campo>

      {esValido && campos.tipo !== 'destacado' && (
        <p className="text-sm text-tenue">
          Queda: <span className="font-semibold text-acento">{describirRegla(datos)}</span>
        </p>
      )}

      <div className="flex flex-col gap-2 pt-2 md:flex-row-reverse">
        <button type="submit" className={`${botonPrimario} h-12 flex-1`}>
          Guardar
        </button>
        {promo && (
          <button type="button" onClick={cambiarActiva} className={`${botonSecundario} h-12 flex-1`}>
            {promo.activa ? 'Pausar promo' : 'Reactivar promo'}
          </button>
        )}
      </div>
    </form>
  )
}

interface ElegirProductosProps {
  elegidos: PromoProducto[]
  conCantidad: boolean
  error: string | null
  alCambiar: (productos: PromoProducto[]) => void
}

function ElegirProductos({ elegidos, conCantidad, error, alCambiar }: ElegirProductosProps) {
  const productos = useLiveQuery(() => db.productos.toArray(), [])
  const [busqueda, setBusqueda] = useState('')
  const porId = useMemo(() => new Map((productos ?? []).map((p) => [p.id, p])), [productos])

  const termino = normalizar(busqueda)
  const resultados = termino
    ? (productos ?? [])
        .filter((p) => p.activo && !elegidos.some((e) => e.producto_id === p.id))
        .filter((p) => normalizar(p.nombre).includes(termino) || p.codigo_barras?.includes(termino))
        .slice(0, 6)
    : []

  const agregar = (producto: Producto) => {
    alCambiar([...elegidos, { producto_id: producto.id, cantidad: 1 }])
    setBusqueda('')
  }
  const cambiarCantidad = (id: string, cantidad: number) =>
    alCambiar(elegidos.map((e) => (e.producto_id === id ? { ...e, cantidad: Math.min(99, Math.max(1, cantidad)) } : e)))

  return (
    <Campo etiqueta={conCantidad ? 'Qué lleva el combo' : 'Productos'} grupo error={error}>
      {elegidos.length > 0 && (
        <ul className="mb-2 flex flex-col gap-1">
          {elegidos.map((elegido) => {
            const producto = porId.get(elegido.producto_id)
            const categoria = datosCategoria(producto?.categoria)
            return (
              <li key={elegido.producto_id} className="flex min-h-11 animate-entra items-center gap-2.5 rounded-xl bg-tarjeta py-1 pr-1 pl-3">
                <span className={`h-6 w-1 shrink-0 rounded-full ${categoria?.color ?? 'bg-borde'}`} />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{producto?.nombre ?? 'Producto borrado'}</span>
                {conCantidad && (
                  <span className="flex items-center gap-1">
                    <button type="button" onClick={() => cambiarCantidad(elegido.producto_id, elegido.cantidad - 1)} aria-label="Uno menos" className="h-8 w-8 rounded-full bg-elevado text-tenue hover:text-tinta">
                      −
                    </button>
                    <span className="w-6 text-center text-sm font-bold">{elegido.cantidad}</span>
                    <button type="button" onClick={() => cambiarCantidad(elegido.producto_id, elegido.cantidad + 1)} aria-label="Uno más" className="h-8 w-8 rounded-full bg-elevado text-tenue hover:text-tinta">
                      +
                    </button>
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => alCambiar(elegidos.filter((e) => e.producto_id !== elegido.producto_id))}
                  aria-label={`Quitar ${producto?.nombre ?? 'producto'}`}
                  className="h-8 w-8 shrink-0 rounded-full text-lg text-apagado hover:bg-elevado hover:text-tinta"
                >
                  ×
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <label className="flex h-11 items-center gap-2 rounded-xl bg-elevado px-3.5 text-tenue ring-1 ring-transparent ring-inset focus-within:ring-acento">
        <IconoBuscar tamano={16} />
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Agregá un producto por nombre o código"
          aria-label="Buscar producto para la promo"
          className="min-w-0 flex-1 bg-transparent text-base text-tinta outline-none placeholder:text-apagado"
        />
      </label>
      {resultados.length > 0 && (
        <ul className="mt-1 flex flex-col gap-0.5">
          {resultados.map((producto) => (
            <li key={producto.id}>
              <button type="button" onClick={() => agregar(producto)} className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-tarjeta">
                <span className="truncate">{producto.nombre}</span>
                <span className="shrink-0 text-tenue">{formatearPesosCorto(producto.precio_venta)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Campo>
  )
}
