import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useEffectEvent, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { EscanerCamara } from '../components/EscanerCamara'
import { IconoCamara, IconoRecibo } from '../components/Iconos'
import { FormularioProducto } from '../components/inventario/FormularioProducto'
import { ModalTicket } from '../components/ticket/ModalTicket'
import { AbrirCaja } from '../components/venta/AbrirCaja'
import { ModalDosMedios } from '../components/venta/ModalDosMedios'
import { ModalMonto } from '../components/venta/ModalMonto'
import { ModalPeso } from '../components/venta/ModalPeso'
import { ModalVarios } from '../components/venta/ModalVarios'
import { PanelVenta } from '../components/venta/PanelVenta'
import { ListaVirtual } from '../components/ListaVirtual'
import { ElegirQuienAtiende } from '../components/turnos/ElegirQuienAtiende'
import { Modal } from '../components/Modal'
import { useCarrito, type ItemCarrito } from '../hooks/useCarrito'
import { useEscaner } from '../hooks/useEscaner'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { useVivo } from '../hooks/useVivo'
import { elegirQuienAtiende, useAtiende } from '../lib/atiende'
import { useCajaAbierta } from '../lib/cajas'
import { camaraDisponible } from '../lib/camara'
import { formatearCantidad } from '../lib/cantidad'
import { CATEGORIAS } from '../lib/categorias'
import { db } from '../lib/db'
import { formatearPesosCorto } from '../lib/dinero'
import { accionChica, claseChip, letraQueEntra, rotulo } from '../lib/estilos'
import { useEmpleados } from '../lib/empleados'
import { describirLinea } from '../lib/lineaVenta'
import type { Categoria, MedioPago, Producto, Venta, VentaPago } from '../lib/modelos'
import { filtrarProductos } from '../lib/busqueda'
import { buscarPorCodigo } from '../lib/productos'
import { pareceCodigoDeBarras } from '../lib/texto'
import { nuevoId } from '../lib/uuid'
import { registrarVenta } from '../lib/ventas'
import type { VentaEnVivo } from '../lib/vivo'

type ModalAbierto =
  | { tipo: 'peso'; producto: Producto }
  | { tipo: 'monto'; producto: Producto }
  | { tipo: 'varios' }
  | { tipo: 'dos-medios' }
  | { tipo: 'crear'; codigo: string }
  | { tipo: 'camara' }
  | { tipo: 'ticket'; venta: Venta }
  | { tipo: 'hoja' }
  | { tipo: 'atiende'; pagos?: VentaPago[] }


// En PC/tablet con pistola conviene que el buscador tenga siempre el foco.
// En el celular no: abriría el teclado en pantalla a cada rato.
const tienePunteroFino = window.matchMedia('(pointer: fine)').matches

export function VentaPage() {
  const caja = useCajaAbierta()

  if (caja === undefined) return null
  if (caja === null) return <AbrirCaja />
  return <PuntoDeVenta cajaId={caja.id} />
}

function PuntoDeVenta({ cajaId }: { cajaId: string }) {
  const carrito = useCarrito()
  const productos = useLiveQuery(() => db.productos.filter((p) => p.activo).toArray(), [])
  const [busqueda, setBusqueda] = useState('')
  const [categoria, setCategoria] = useState<Categoria | null>(null)
  const [modal, setModal] = useState<ModalAbierto | null>(null)
  const [codigoDesconocido, setCodigoDesconocido] = useState<string | null>(null)
  const [ultimaVenta, setUltimaVenta] = useState<{ venta: Venta; vuelto: number } | null>(null)
  const [medio, setMedio] = useState<MedioPago>('efectivo')
  // Se guarda junto al total para el que se eligió: si después cambia la venta, deja de valer solo.
  const [pagaCon, setPagaCon] = useState<{ total: number; monto: number } | null>(null)
  const [codigosDelCelu, setCodigosDelCelu] = useState<string[]>([])
  const procesandoDelCelu = useRef(false)
  const inputBusqueda = useRef<HTMLInputElement>(null)
  const seccionProductos = useRef<HTMLElement>(null)
  const dosColumnas = useMediaQuery('(min-width: 1280px)')
  const atiende = useAtiende(cajaId)
  const empleados = useEmpleados()
  const { enviar: enviarEnVivo } = useVivo('caja', (mensaje) => {
    if (mensaje.tipo === 'codigo') setCodigosDelCelu((cola) => [...cola, mensaje.codigo])
  })

  const recibido = pagaCon?.total === carrito.total ? pagaCon.monto : null
  const hayItems = carrito.items.length > 0

  const buscando = busqueda.trim() !== ''
  const visibles = useMemo(() => filtrarProductos(productos ?? [], busqueda, categoria), [productos, busqueda, categoria])

  const elegirCategoria = (valor: Categoria | null) => {
    setCategoria(valor)
    setBusqueda('')
  }

  const cantidadPorCategoria = useMemo(() => {
    const conteo = new Map<Categoria, number>()
    for (const p of productos ?? []) if (p.categoria) conteo.set(p.categoria, (conteo.get(p.categoria) ?? 0) + 1)
    return conteo
  }, [productos])

  const opcionesCategoria = [
    { valor: null, nombre: 'Todos', color: null, suave: null, texto: null, cantidad: productos?.length ?? 0 },
    ...CATEGORIAS.map((c) => ({ ...c, cantidad: cantidadPorCategoria.get(c.valor) ?? 0 })),
  ]

  const productoPorId = useMemo(() => new Map((productos ?? []).map((p) => [p.id, p])), [productos])

  const lineaPorProducto = useMemo(
    () => new Map(carrito.items.filter((i) => i.producto_id && i.unidad === 'unidad').map((i) => [i.producto_id!, i])),
    [carrito.items],
  )

  const enfocarBusqueda = () => {
    if (tienePunteroFino) setTimeout(() => inputBusqueda.current?.focus())
  }

  const cerrarModal = () => {
    setModal(null)
    enfocarBusqueda()
  }

  const agregar = (producto: Producto) => {
    setBusqueda('')
    setCodigoDesconocido(null)
    setUltimaVenta(null)
    if (producto.precio_libre) setModal({ tipo: 'monto', producto })
    else if (producto.unidad === 'kg') setModal({ tipo: 'peso', producto })
    else carrito.agregarProducto(producto)
  }

  const procesarCodigo = async (codigo: string) => {
    const producto = await buscarPorCodigo(codigo)
    if (producto) return agregar(producto)
    setBusqueda('')
    setCodigoDesconocido(codigo)
    navigator.vibrate?.([60, 60, 60])
  }

  useEscaner(procesarCodigo, modal === null)

  // Con una ventana abierta los códigos del celu esperan: no pisan un peso a medio cargar.
  const recibeDelCelu = modal === null || modal.tipo === 'hoja'

  const procesarDelCelu = useEffectEvent((codigo: string) => procesarCodigo(codigo))

  // De a uno: si el código abre una ventana (un producto por kg), los que siguen esperan a que se cierre.
  useEffect(() => {
    if (!recibeDelCelu || codigosDelCelu.length === 0 || procesandoDelCelu.current) return
    procesandoDelCelu.current = true
    void procesarDelCelu(codigosDelCelu[0]).finally(() => {
      procesandoDelCelu.current = false
      setCodigosDelCelu((cola) => cola.slice(1))
    })
  }, [recibeDelCelu, codigosDelCelu])

  const quienAtiende = atiende?.empleadoId ? (empleados?.find((e) => e.id === atiende.empleadoId) ?? null) : null

  const ventaEnVivo = useMemo<VentaEnVivo>(
    () => ({
      items: carrito.items.map((item) => {
        const producto = item.producto_id ? productoPorId.get(item.producto_id) : undefined
        return { id: item.id, nombre: item.nombre, subtotal: item.subtotal, categoria: producto?.categoria ?? null, ...describirLinea(item, producto) }
      }),
      descuentos: carrito.descuentos.map((d) => ({ id: d.promo_id, nombre: d.nombre, monto: d.monto })),
      total: carrito.total,
      recibido: medio === 'efectivo' ? recibido : null,
      cobrada: ultimaVenta && { id: ultimaVenta.venta.id, total: ultimaVenta.venta.total, vuelto: ultimaVenta.vuelto },
      atiende: quienAtiende && { id: quienAtiende.id, nombre: quienAtiende.nombre },
    }),
    [carrito.items, carrito.descuentos, carrito.total, medio, recibido, ultimaVenta, productoPorId, quienAtiende],
  )

  useEffect(() => {
    enviarEnVivo({ tipo: 'venta', venta: ventaEnVivo })
  }, [ventaEnVivo, enviarEnVivo])

  // Con dos o más en el turno y nadie elegido, primero se pregunta quién atiende y después se cobra.
  const cobrar = async (pagos?: VentaPago[], quien = atiende?.empleadoId ?? null) => {
    if (!hayItems) return
    if (!pagos && medio === 'efectivo' && recibido !== null && recibido < carrito.total) return
    if (quien === null && atiende && atiende.presentes.length > 0) return setModal({ tipo: 'atiende', pagos })
    const definitivos = pagos ?? [
      // Sin "paga con" se toma como que pagó justo.
      { id: nuevoId(), medio, monto: carrito.total, recibido: medio === 'efectivo' ? (recibido ?? carrito.total) : null },
    ]
    const items = carrito.items.map(({ unidad: _unidad, ...item }) => item)
    const venta = await registrarVenta(cajaId, quien, items, carrito.descuentos, definitivos)
    const efectivo = definitivos.find((p) => p.recibido !== null)
    setUltimaVenta({ venta, vuelto: efectivo ? efectivo.recibido! - efectivo.monto : 0 })
    carrito.vaciar()
    setMedio('efectivo')
    setPagaCon(null)
    cerrarModal()
  }

  const alPresionarEnBusqueda = (evento: KeyboardEvent<HTMLInputElement>) => {
    if (evento.key !== 'Enter') return
    evento.preventDefault()
    const texto = busqueda.trim()
    if (!texto) void cobrar()
    else if (pareceCodigoDeBarras(texto)) void procesarCodigo(texto)
    else if (visibles.length > 0) agregar(visibles[0])
  }

  const panel = (enHoja: boolean) => (
    <PanelVenta
      enHoja={enHoja}
      carrito={carrito}
      productoDe={(id) => (id ? productoPorId.get(id) : undefined)}
      medio={medio}
      alCambiarMedio={setMedio}
      recibido={recibido}
      alCambiarRecibido={(monto) => setPagaCon(monto === null ? null : { total: carrito.total, monto })}
      ultimaVenta={ultimaVenta}
      alVerTicket={(venta) => setModal({ tipo: 'ticket', venta })}
      alVarios={() => setModal({ tipo: 'varios' })}
      alDosMedios={() => setModal({ tipo: 'dos-medios' })}
      alCobrar={() => void cobrar()}
    />
  )

  return (
    <div className="flex h-full">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-col gap-2 px-4 pt-1 md:gap-4 md:px-8 md:pt-7">
          <div className="flex items-end gap-3 border-b-2 border-linea focus-within:border-tinta">
            <input
              ref={inputBusqueda}
              type="search"
              autoFocus={tienePunteroFino}
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              onKeyDown={alPresionarEnBusqueda}
              placeholder="¿Qué lleva?"
              aria-label="Buscar producto o escanear un código"
              className="min-w-0 flex-1 bg-transparent pb-1 font-display text-[40px] leading-tight text-tinta outline-none placeholder:text-apagado md:text-[56px]"
            />
            {tienePunteroFino && <span className="hidden pb-3 font-mono text-xs text-tenue lg:inline">{buscando ? '↵ agrega' : '↵ cobra'}</span>}
            {camaraDisponible && (
              <button
                onClick={() => setModal({ tipo: 'camara' })}
                className="mb-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-tenue hover:bg-elevado hover:text-tinta"
                aria-label="Escanear con la cámara"
              >
                <IconoCamara tamano={22} />
              </button>
            )}
          </div>

          {codigoDesconocido && (
            <div className="flex animate-sacude flex-wrap items-center gap-x-4 gap-y-1">
              <span className="text-error">
                No existe el código <strong className="font-mono">{codigoDesconocido}</strong>
              </span>
              <button onClick={() => setModal({ tipo: 'crear', codigo: codigoDesconocido })} className={accionChica}>
                + Crear el producto
              </button>
            </div>
          )}

          {/* Buscando, las categorías no filtran: en el celu se esconden para que, con el teclado abierto, entren más resultados. */}
          <div
            role="group"
            aria-label="Categorías"
            className={`-mx-4 flex gap-x-6 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0 ${buscando ? 'max-md:hidden' : ''}`}
          >
            {opcionesCategoria.map((opcion) => {
              if (opcion.valor && opcion.cantidad === 0) return null
              const elegida = !buscando && categoria === opcion.valor
              return (
                <button
                  key={opcion.nombre}
                  onClick={() => elegirCategoria(elegida ? null : opcion.valor)}
                  aria-pressed={elegida}
                  className={`${claseChip(elegida)} md:text-[27px]`}
                >
                  {opcion.nombre}
                  <sup className="font-mono text-[11px] not-italic text-tenue">{opcion.cantidad}</sup>
                </button>
              )
            })}
          </div>
        </div>

        <section ref={seccionProductos} className="min-h-0 flex-1 overflow-y-auto px-4 pt-2 pb-4 md:px-8">
          {buscando && (
            <p className={`${rotulo} pt-2 pb-1 text-tenue`}>
              {visibles.length} {visibles.length === 1 ? 'resultado' : 'resultados'}
            </p>
          )}
          {visibles.length === 0 && (
            <p className="py-6 text-tenue">
              {!buscando ? 'Todavía no hay productos en esta categoría.' : pareceCodigoDeBarras(busqueda) ? 'Enter para buscar ese código.' : 'Ningún producto coincide.'}
            </p>
          )}
          <ListaVirtual
            elementos={visibles}
            contenedor={seccionProductos}
            clave={(producto) => producto.id}
            columnas={dosColumnas ? 2 : 1}
            alturaEstimada={48}
            claseFila="grid grid-cols-1 gap-x-10 xl:grid-cols-2"
            renderizar={(producto, indice) => (
              <FilaProducto
                destacada={buscando && indice === 0 && tienePunteroFino}
                producto={producto}
                linea={lineaPorProducto.get(producto.id)}
                alAgregar={() => agregar(producto)}
              />
            )}
          />
        </section>

        <div className="shrink-0 px-3 lg:hidden">
          <div className="papel mb-0! flex items-center gap-3 px-5 pt-3 pb-4 after:top-auto after:bottom-full after:rotate-180">
            {hayItems ? (
              <>
                <button onClick={() => setModal({ tipo: 'hoja' })} className="@container flex min-w-0 flex-1 flex-col text-left">
                  <span className="font-mono text-[11px] tracking-[0.08em] text-papel-tenue">
                    {carrito.items.length} EN EL TICKET · VER ⌃
                  </span>
                  <span
                    key={carrito.total}
                    style={letraQueEntra(formatearPesosCorto(carrito.total), 40, '100cqi')}
                    className="origin-bottom-left animate-pulso font-display leading-none whitespace-nowrap"
                  >
                    {formatearPesosCorto(carrito.total)}
                  </span>
                </button>
                <button onClick={() => setModal({ tipo: 'hoja' })} className="sello -mt-10 h-[104px] w-[104px] shrink-0">
                  <span className="font-display text-[28px] leading-none italic">Cobrar</span>
                </button>
              </>
            ) : (
              <>
                <span className="min-w-0 flex-1 text-sm text-papel-tenue">
                  {ultimaVenta ? (
                    <>
                      Venta de {formatearPesosCorto(ultimaVenta.venta.total)}
                      {ultimaVenta.vuelto > 0 && (
                        <>
                          {' · '}Vuelto <strong className="text-papel-verde">{formatearPesosCorto(ultimaVenta.vuelto)}</strong>
                        </>
                      )}
                    </>
                  ) : (
                    'El ticket está vacío'
                  )}
                </span>
                {ultimaVenta && (
                  <button
                    onClick={() => setModal({ tipo: 'ticket', venta: ultimaVenta.venta })}
                    className="flex h-11 w-11 items-center justify-center rounded-full text-papel-tenue hover:text-papel-tinta"
                    aria-label="Ver ticket"
                  >
                    <IconoRecibo tamano={18} />
                  </button>
                )}
                <button onClick={() => setModal({ tipo: 'varios' })} className="min-h-11 text-sm font-semibold text-papel-tinta">
                  + Monto suelto
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <aside className="hidden w-[400px] shrink-0 flex-col px-7 pt-7 pb-4 lg:flex xl:w-[430px]">{panel(false)}</aside>

      {modal?.tipo === 'hoja' && (
        <Modal titulo="El ticket" alCerrar={cerrarModal}>
          <div className="pt-2">{panel(true)}</div>
        </Modal>
      )}
      {modal?.tipo === 'peso' && (
        <ModalPeso
          producto={modal.producto}
          alCerrar={cerrarModal}
          alConfirmar={(cantidad, subtotal) => {
            carrito.agregarPesado(modal.producto, cantidad, subtotal)
            cerrarModal()
          }}
        />
      )}
      {modal?.tipo === 'monto' && (
        <ModalMonto
          producto={modal.producto}
          alCerrar={cerrarModal}
          alConfirmar={(monto) => {
            carrito.agregarPrecioLibre(modal.producto, monto)
            cerrarModal()
          }}
        />
      )}
      {modal?.tipo === 'varios' && (
        <ModalVarios
          alCerrar={cerrarModal}
          alConfirmar={(monto, descripcion) => {
            setUltimaVenta(null)
            carrito.agregarVarios(monto, descripcion)
            cerrarModal()
          }}
        />
      )}
      {modal?.tipo === 'dos-medios' && <ModalDosMedios total={carrito.total} alCerrar={cerrarModal} alConfirmar={(pagos) => void cobrar(pagos)} />}
      {modal?.tipo === 'ticket' && <ModalTicket venta={modal.venta} alCerrar={cerrarModal} />}
      {modal?.tipo === 'atiende' && atiende && empleados && (
        <ElegirQuienAtiende
          candidatos={empleados.filter((e) => atiende.presentes.includes(e.id))}
          detalle="Antes de cobrar: esta venta y las que siguen quedan a su nombre."
          alCerrar={cerrarModal}
          alElegir={(id) => {
            elegirQuienAtiende(cajaId, id)
            void cobrar(modal.pagos, id)
          }}
        />
      )}
      {modal?.tipo === 'crear' && (
        <FormularioProducto
          codigoInicial={modal.codigo}
          alCerrar={cerrarModal}
          alCrear={async (id) => {
            const producto = await db.productos.get(id)
            if (producto) agregar(producto)
          }}
        />
      )}
      {modal?.tipo === 'camara' && (
        <EscanerCamara
          alCerrar={cerrarModal}
          alDetectar={(codigo) => {
            setModal(null)
            void procesarCodigo(codigo)
          }}
        />
      )}
    </div>
  )
}

interface FilaProps {
  producto: Producto
  // Con teclado, Enter agrega el primer resultado: se marca cuál es.
  destacada?: boolean
  linea: ItemCarrito | undefined
  alAgregar: () => void
}

// Como un renglón de carta: nombre, puntos y precio. Si ya está en la venta lleva un sello con la cantidad.
function FilaProducto({ producto, destacada = false, linea, alAgregar }: FilaProps) {
  const stock = etiquetaStock(producto)

  return (
    <button
      onClick={alAgregar}
      aria-label={`Agregar ${producto.nombre}`}
      className={`flex min-h-12 w-full items-baseline gap-2.5 rounded-lg py-2 text-left transition hover:text-acento ${destacada ? '-mx-2 bg-elevado px-2' : ''} ${linea ? 'text-acento' : ''}`}
    >
      <span className="flex min-w-0 shrink flex-col">
        <span className={`break-words ${linea ? 'font-display text-[20px] leading-tight italic' : 'text-base'}`}>{producto.nombre}</span>
        {stock.alerta && <span className="font-mono text-[11px] text-error">{stock.texto}</span>}
      </span>
      <span aria-hidden="true" className="puntos" />
      <span className="shrink-0 font-mono text-sm whitespace-nowrap">{etiquetaPrecio(producto)}</span>
      {linea && (
        <span key={linea.cantidad} className="flex h-8 w-8 shrink-0 -rotate-12 animate-sella items-center justify-center self-center rounded-full bg-sello font-mono text-[11px] font-semibold text-sello-tinta">
          ×{linea.cantidad}
        </span>
      )}
    </button>
  )
}

function etiquetaPrecio(producto: Producto) {
  if (producto.precio_libre) return 'Precio libre'
  return formatearPesosCorto(producto.precio_venta) + (producto.unidad === 'kg' ? ' /kg' : '')
}

function etiquetaStock(producto: Producto): { texto: string; alerta: boolean } {
  if (producto.precio_libre) return { texto: 'Se pide el monto', alerta: false }
  const bajo = producto.stock <= 0 || producto.stock <= producto.stock_minimo
  if (producto.unidad === 'kg') return { texto: formatearCantidad(producto.stock, 'kg'), alerta: bajo }
  if (producto.stock <= 0) return { texto: 'Sin stock', alerta: true }
  return { texto: bajo ? `Quedan ${producto.stock}` : `Stock ${producto.stock}`, alerta: bajo }
}
