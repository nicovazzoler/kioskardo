import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useEffectEvent, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { EscanerCamara } from '../components/EscanerCamara'
import { IconoBuscar, IconoCamara, IconoRecibo } from '../components/Iconos'
import { FormularioProducto } from '../components/inventario/FormularioProducto'
import { ModalTicket } from '../components/ticket/ModalTicket'
import { AbrirCaja } from '../components/venta/AbrirCaja'
import { ModalDosMedios } from '../components/venta/ModalDosMedios'
import { ModalMonto } from '../components/venta/ModalMonto'
import { ModalPeso } from '../components/venta/ModalPeso'
import { ModalVarios } from '../components/venta/ModalVarios'
import { PanelVenta } from '../components/venta/PanelVenta'
import { ElegirQuienAtiende } from '../components/turnos/ElegirQuienAtiende'
import { Modal } from '../components/Modal'
import { useCarrito, type ItemCarrito } from '../hooks/useCarrito'
import { useEscaner } from '../hooks/useEscaner'
import { useVivo } from '../hooks/useVivo'
import { elegirQuienAtiende, useAtiende } from '../lib/atiende'
import { useCajaAbierta } from '../lib/cajas'
import { camaraDisponible } from '../lib/camara'
import { formatearCantidad } from '../lib/cantidad'
import { CATEGORIAS, datosCategoria } from '../lib/categorias'
import { db } from '../lib/db'
import { formatearPesosCorto } from '../lib/dinero'
import { botonPrimario, botonSecundario } from '../lib/estilos'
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
        <div className="flex flex-col gap-3 px-4 pt-2 md:gap-5 md:px-7 md:pt-6">
          <div className="flex items-center gap-4">
            <h1 className="hidden text-[22px] font-extrabold tracking-tight md:block">Venta</h1>
            <label className="flex h-[46px] min-w-0 flex-1 items-center gap-2.5 rounded-xl bg-tarjeta px-4 text-tenue ring-1 ring-transparent focus-within:ring-acento">
              <IconoBuscar tamano={18} />
              <input
                ref={inputBusqueda}
                type="search"
                autoFocus={tienePunteroFino}
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                onKeyDown={alPresionarEnBusqueda}
                placeholder="Buscá o escaneá un código"
                aria-label="Buscar producto"
                className="min-w-0 flex-1 bg-transparent text-[15px] text-tinta outline-none placeholder:text-apagado"
              />
              {tienePunteroFino && <span className="hidden text-xs text-apagado lg:inline">{buscando ? 'Enter = agregar' : 'Enter = cobrar'}</span>}
            </label>
            {camaraDisponible && (
              <button
                onClick={() => setModal({ tipo: 'camara' })}
                className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl bg-tarjeta text-acento hover:text-tinta"
                aria-label="Escanear con la cámara"
              >
                <IconoCamara tamano={22} />
              </button>
            )}
          </div>

          {codigoDesconocido && (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-error/12 px-4 py-2.5">
              <span className="text-error">
                No existe el código <strong className="font-mono">{codigoDesconocido}</strong>
              </span>
              <button onClick={() => setModal({ tipo: 'crear', codigo: codigoDesconocido })} className={`${botonPrimario} shrink-0 px-4 py-2 text-sm`}>
                Crear producto
              </button>
            </div>
          )}

          {/* En el celu, píldoras: los mosaicos de la tablet se comen media pantalla. */}
          <div role="group" aria-label="Categorías" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] md:hidden">
            {opcionesCategoria.map((opcion) => {
              if (!opcion.valor || opcion.cantidad === 0) return null
              const elegida = !buscando && categoria === opcion.valor
              return (
                <button
                  key={opcion.nombre}
                  onClick={() => elegirCategoria(elegida ? null : opcion.valor)}
                  aria-pressed={elegida}
                  className={`h-[34px] shrink-0 rounded-full px-3 text-[13px] font-bold transition ${elegida ? `${opcion.color} text-fondo` : `${opcion.suave} ${opcion.texto}`}`}
                >
                  {opcion.nombre}
                </button>
              )
            })}
          </div>

          <div role="group" aria-label="Categorías" className="hidden gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none] md:flex">
            {opcionesCategoria.map((opcion, indice) => {
              const elegida = !buscando && categoria === opcion.valor
              const apagada = !buscando && categoria !== null && !elegida
              return (
                <button
                  key={opcion.nombre}
                  onClick={() => elegirCategoria(elegida ? null : opcion.valor)}
                  aria-pressed={elegida}
                  style={{ animationDelay: `${indice * 40}ms` }}
                  className={`flex h-[88px] min-w-32 flex-1 shrink-0 animate-sube flex-col items-start justify-between rounded-[14px] p-2.5 text-left transition ${
                    opcion.color ? `${opcion.color} text-fondo` : 'bg-elevado text-tinta'
                  } ${elegida ? '-translate-y-0.5 shadow-lg shadow-black/40' : ''} ${apagada ? 'opacity-35' : ''}`}
                >
                  <span className="flex h-[26px] w-[26px] items-center justify-center rounded-lg bg-black/10 text-[13px] font-extrabold">
                    {opcion.nombre[0]}
                  </span>
                  <span className="flex flex-col">
                    <span className="text-sm leading-tight font-semibold">{opcion.nombre}</span>
                    <span className="text-xs opacity-70">
                      {opcion.cantidad} {opcion.cantidad === 1 ? 'producto' : 'productos'}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <section className="min-h-0 flex-1 overflow-y-auto px-4 pt-3 pb-4 md:px-7 md:pt-0">
          <div className={`items-baseline gap-3 pt-4 pb-2.5 ${buscando ? 'flex' : 'hidden md:flex'}`}>
            <h2 className="min-w-0 truncate text-lg font-bold tracking-tight">
              {buscando ? `Buscando «${busqueda.trim()}»` : (datosCategoria(categoria)?.nombre ?? 'Todos los productos')}
            </h2>
            <span className="shrink-0 text-sm text-tenue">
              {visibles.length} {visibles.length === 1 ? 'producto' : 'productos'}
            </span>
          </div>
          {visibles.length === 0 && (
            <p className="rounded-xl bg-tarjeta px-4 py-6 text-tenue">
              {!buscando ? 'Todavía no hay productos en esta categoría.' : pareceCodigoDeBarras(busqueda) ? 'Enter para buscar ese código.' : 'Ningún producto coincide.'}
            </p>
          )}
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:gap-2.5 xl:grid-cols-4">
            {visibles.map((producto, indice) => (
              <TarjetaProducto
                key={producto.id}
                destacada={buscando && indice === 0 && tienePunteroFino}
                producto={producto}
                linea={lineaPorProducto.get(producto.id)}
                alAgregar={() => agregar(producto)}
                alCambiarCantidad={carrito.cambiarCantidad}
              />
            ))}
          </ul>
        </section>

        <div className="bg-panel px-4 py-3 lg:hidden">
          {hayItems ? (
            <div className="flex items-center gap-3">
              <button onClick={() => setModal({ tipo: 'hoja' })} className="flex min-w-0 flex-1 flex-col text-left">
                <span className="text-xs text-tenue">
                  {carrito.items.length} en la venta · <span className="underline">Ver venta</span>
                </span>
                <span key={carrito.total} className="origin-bottom-left animate-pulso text-[32px] leading-tight font-extrabold tracking-tight">
                  {formatearPesosCorto(carrito.total)}
                </span>
              </button>
              <button onClick={() => setModal({ tipo: 'hoja' })} className={`${botonPrimario} h-14 px-[26px] text-[17px] font-extrabold`}>
                Cobrar
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              {ultimaVenta ? (
                <>
                  <span className="flex-1 text-sm">
                    Venta de {formatearPesosCorto(ultimaVenta.venta.total)}
                    {ultimaVenta.vuelto > 0 && (
                      <>
                        {' · '}Vuelto <strong className="text-acento">{formatearPesosCorto(ultimaVenta.vuelto)}</strong>
                      </>
                    )}
                  </span>
                  <button
                    onClick={() => setModal({ tipo: 'ticket', venta: ultimaVenta.venta })}
                    className={`${botonSecundario} flex h-11 w-11 items-center justify-center`}
                    aria-label="Ver ticket"
                  >
                    <IconoRecibo tamano={18} />
                  </button>
                </>
              ) : (
                <span className="flex-1 text-sm text-tenue">Sin productos en la venta</span>
              )}
              <button onClick={() => setModal({ tipo: 'varios' })} className={`${botonSecundario} h-11 px-3 text-sm`}>
                Varios $
              </button>
            </div>
          )}
        </div>
      </div>

      <aside className="hidden w-[360px] shrink-0 bg-panel p-[22px] lg:block">{panel(false)}</aside>

      {modal?.tipo === 'hoja' && (
        <Modal titulo="Venta actual" alCerrar={cerrarModal}>
          {panel(true)}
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

interface TarjetaProps {
  producto: Producto
  // Con teclado, Enter agrega el primer resultado: se marca cuál es.
  destacada?: boolean
  linea: ItemCarrito | undefined
  alAgregar: () => void
  alCambiarCantidad: (id: string, cantidad: number) => void
}

// Pintada entera cuando ya está en la venta; si no, con el color de su categoría de fondo.
function TarjetaProducto({ producto, destacada = false, linea, alAgregar, alCambiarCantidad }: TarjetaProps) {
  const stock = etiquetaStock(producto)
  const cat = datosCategoria(producto.categoria)
  const llena = !!linea
  const fondo = llena ? `${cat?.color ?? 'bg-tinta'} text-fondo` : `${cat?.suave ?? 'bg-tarjeta'} text-tinta`
  const botonPaso = `flex h-8 w-8 items-center justify-center rounded-lg border text-base ${llena ? 'border-black/30' : 'border-tinta/25'}`

  return (
    <li className={`flex h-24 flex-col rounded-xl md:h-[136px] transition hover:-translate-y-0.5 active:scale-[.97] ${fondo} ${destacada ? 'ring-2 ring-acento' : ''}`}>
      <button
        onClick={alAgregar}
        className="flex min-h-0 flex-1 flex-col justify-between px-3 py-2.5 text-left md:justify-start md:gap-1 md:px-3.5 md:pt-3 md:pb-0"
        aria-label={`Agregar ${producto.nombre}`}
      >
        <span className={`flex items-center gap-1.5 text-[11px] font-semibold md:text-xs ${llena ? 'text-black/65' : (cat?.texto ?? 'text-tenue')}`}>
          <span className={`hidden h-[7px] w-[7px] rounded-full md:block ${llena ? 'bg-fondo' : (cat?.color ?? 'bg-tenue')}`} />
          <span className="min-w-0 flex-1 truncate">{cat?.nombre ?? 'Sin categoría'}</span>
          {linea && <span className="text-[13px] font-extrabold text-fondo md:hidden">× {linea.cantidad}</span>}
        </span>
        <span className="line-clamp-2 text-sm leading-tight font-semibold md:text-[15px]">{producto.nombre}</span>
        <span className={`text-[13px] md:text-sm ${llena ? 'text-black/70' : 'text-tinta-suave'}`}>{etiquetaPrecio(producto)}</span>
      </button>
      {/* En el celu la cantidad se cambia en la hoja de la venta. */}
      <div className="hidden h-10 shrink-0 items-center justify-between gap-2 px-3 pb-1 md:flex">
        {!linea && <span className={`min-w-0 truncate text-xs ${stock.alerta ? 'font-semibold text-error' : 'text-tenue'}`}>{stock.texto}</span>}
        {linea && (
          <span className="ml-auto flex shrink-0 items-center gap-1.5">
            <button onClick={() => alCambiarCantidad(linea.id, linea.cantidad - 1)} aria-label={`Sacar uno de ${producto.nombre}`} className={botonPaso}>
              −
            </button>
            <span className="min-w-4 text-center text-sm font-extrabold">{linea.cantidad}</span>
            <button onClick={() => alCambiarCantidad(linea.id, linea.cantidad + 1)} aria-label={`Sumar uno de ${producto.nombre}`} className={botonPaso}>
              +
            </button>
          </span>
        )}
      </div>
    </li>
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
