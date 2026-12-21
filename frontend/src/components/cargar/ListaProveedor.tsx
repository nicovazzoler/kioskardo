import { useState, type DragEvent } from 'react'
import { Link } from 'react-router'
import { useConCodigo } from '../../hooks/useConCodigo'
import { ErrorArchivo, MAX_ARCHIVOS, prepararArchivos } from '../../lib/archivosLista'
import { conNombreRecordado, cruzar, proponer, type Par } from '../../lib/cruceLista'
import { db } from '../../lib/db'
import { centavosATexto, formatearPesosCorto, parsearPesos } from '../../lib/dinero'
import { accionChica, claseChip, rotulo } from '../../lib/estilos'
import { ErrorGemini, leerLista, useClaveGemini, type FilaLeida } from '../../lib/gemini'
import type { Producto } from '../../lib/modelos'
import { guardarProducto } from '../../lib/productos'
import { InputPesos } from '../Campos'
import { IconoLista, IconoTilde } from '../Iconos'
import { ElegirProducto } from './ElegirProducto'

type Etapa =
  | { tipo: 'elegir'; error?: string }
  | { tipo: 'leyendo'; cancelar: AbortController }
  | { tipo: 'revisar'; leidas: number; pares: Par[]; sinProducto: FilaLeida[] }
  | { tipo: 'listo'; cantidad: number }

export function ListaProveedor() {
  const clave = useClaveGemini()
  const [etapa, setEtapa] = useState<Etapa>({ tipo: 'elegir' })
  const [archivos, setArchivos] = useState<File[]>([])

  const leer = async () => {
    if (!clave) return
    const cancelar = new AbortController()
    setEtapa({ tipo: 'leyendo', cancelar })
    try {
      const filas = await leerLista(clave, await prepararArchivos(archivos), cancelar.signal)
      if (cancelar.signal.aborted) return
      if (filas.length === 0) throw new ErrorGemini('No se encontraron productos con precio en la lista')
      // Se cruza contra el inventario de este momento: si se sincroniza mientras se revisa, la revisión no se mueve.
      setEtapa({ tipo: 'revisar', leidas: filas.length, ...cruzar(filas, await db.productos.toArray()) })
    } catch (error) {
      if (cancelar.signal.aborted) return
      const conocido = error instanceof ErrorArchivo || error instanceof ErrorGemini
      setEtapa({ tipo: 'elegir', error: conocido ? error.message : 'No se pudo leer la lista. Probá de nuevo' })
    }
  }

  const empezarDeNuevo = () => {
    setArchivos([])
    setEtapa({ tipo: 'elegir' })
  }

  return (
    <>
      <p className="text-sm text-tenue">La IA lee los precios de la lista; vos revisás antes de que cambie nada.</p>
      {!clave ? (
          <FaltaClave />
        ) : etapa.tipo === 'elegir' ? (
          <ElegirArchivos
            archivos={archivos}
            error={etapa.error}
            alCambiar={(nuevos) => {
              setArchivos(nuevos)
              setEtapa({ tipo: 'elegir' })
            }}
            alLeer={leer}
          />
        ) : etapa.tipo === 'leyendo' ? (
          <Leyendo
            alCancelar={() => {
              etapa.cancelar.abort()
              setEtapa({ tipo: 'elegir' })
            }}
          />
        ) : etapa.tipo === 'revisar' ? (
          <Revision {...etapa} alTerminar={(cantidad) => setEtapa({ tipo: 'listo', cantidad })} />
        ) : (
          <Listo cantidad={etapa.cantidad} alLeerOtra={empezarDeNuevo} />
        )}
    </>
  )
}

function FaltaClave() {
  return (
    <div className="flex animate-sube flex-col items-start gap-1">
      <p className="font-display text-[32px] leading-tight">Falta la clave de Gemini</p>
      <p className="max-w-md text-tenue">
        La lectura usa la cuenta gratis de Google Gemini del negocio. Se carga una sola vez en Ajustes de este dispositivo.
      </p>
      <Link to="/ajustes" className={`${accionChica} text-acento!`}>
        Ir a Ajustes →
      </Link>
    </div>
  )
}

interface ElegirArchivosProps {
  archivos: File[]
  error?: string
  alCambiar: (archivos: File[]) => void
  alLeer: () => void
}

function ElegirArchivos({ archivos, error, alCambiar, alLeer }: ElegirArchivosProps) {
  const [encima, setEncima] = useState(false)
  const sumar = (nuevos: FileList | null) => alCambiar([...archivos, ...(nuevos ?? [])])

  const alSoltar = (e: DragEvent) => {
    e.preventDefault()
    setEncima(false)
    sumar(e.dataTransfer.files)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <label
          onDragOver={(e) => {
            e.preventDefault()
            setEncima(true)
          }}
          onDragLeave={() => setEncima(false)}
          onDrop={alSoltar}
          className={`flex cursor-pointer flex-col items-center gap-2 rounded-[20px] border-2 border-dashed px-6 py-10 text-center transition ${encima ? 'border-acento text-acento' : 'border-linea hover:border-tenue'}`}
        >
          <span className="text-acento">
            <IconoLista tamano={34} />
          </span>
          <span className="font-display text-[34px] leading-tight text-tinta">Elegí la lista</span>
          <span className="text-sm text-tenue">Fotos, PDF, Excel (.xlsx) o CSV · hasta {MAX_ARCHIVOS} archivos</span>
          {/* El accept solo ordena el selector: el tipo real se revisa por el contenido al leer. */}
          <input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,application/pdf,.xlsx,.csv"
            onChange={(e) => {
              sumar(e.target.files)
              e.target.value = ''
            }}
            className="sr-only"
          />
        </label>
        <button type="button" onClick={alLeer} disabled={archivos.length === 0} className="sello absolute -right-3 -bottom-14 h-[120px] w-[120px] md:-right-6">
          <span className="font-display text-[30px] leading-none italic">Leer</span>{' '}
          <span className="mt-1 font-mono text-[10px] font-semibold tracking-[0.1em]">LA LISTA</span>
        </button>
      </div>

      {archivos.length > 0 && (
        <ul className="flex flex-col gap-1 pr-32">
          {archivos.map((archivo, i) => (
            <li key={`${archivo.name}-${i}`} className="flex min-h-9 max-w-full animate-entra items-center gap-3 font-mono text-sm">
              <span className="min-w-0 truncate">{archivo.name}</span>
              <button
                type="button"
                onClick={() => alCambiar(archivos.filter((_, j) => j !== i))}
                aria-label={`Sacar ${archivo.name}`}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-tenue hover:bg-elevado hover:text-tinta"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      {error && <p className="animate-sacude text-sm text-error">{error}</p>}

      <p className="max-w-xl pt-6 pr-32 text-xs text-apagado">
        La lista se manda a Google Gemini con la clave de este dispositivo. Con el plan gratis, Google puede usar lo que recibe para
        mejorar sus productos: subí solo la lista de precios.
      </p>
    </div>
  )
}

function Leyendo({ alCancelar }: { alCancelar: () => void }) {
  return (
    <div className="flex animate-sube flex-col items-center gap-3 py-12 text-center">
      <div className="papel relative mb-4! flex h-24 w-20 items-center justify-center overflow-hidden text-tenue">
        <IconoLista tamano={36} />
        <span className="absolute inset-x-2 h-0.5 animate-barrido bg-acento shadow-[0_0_12px_var(--color-acento)]" />
      </div>
      <p className="font-display text-[28px] leading-tight">Leyendo la lista…</p>
      <p className="text-sm text-tenue">Puede tardar hasta un minuto.</p>
      <button type="button" onClick={alCancelar} className={accionChica}>
        Cancelar
      </button>
    </div>
  )
}

interface RevisionProps {
  leidas: number
  pares: Par[]
  sinProducto: FilaLeida[]
  alTerminar: (cantidad: number) => void
}

function Revision({ leidas, alTerminar, ...cruce }: RevisionProps) {
  const [conIva, setConIva] = useState(false)
  const [pares, setPares] = useState(cruce.pares)
  // Los índices de las filas sin producto arrancan en `leidas`: no chocan con los de los pares.
  const [sinProducto, setSinProducto] = useState(cruce.sinProducto.map((fila, i) => ({ fila, indice: leidas + i })))
  const [eligiendo, setEligiendo] = useState<{ fila: FilaLeida; indice: number } | null>(null)
  const [marcadas, setMarcadas] = useState(() => {
    const seguras = cruce.pares.filter((par) => {
      const { cambia, rara } = proponer(par, false)
      return (par.por === 'codigo' || par.por === 'recordado') && cambia && !rara
    })
    return new Set(seguras.map((par) => par.indice))
  })
  // Solo los precios que se tocaron a mano; el resto sigue al sugerido aunque cambie el IVA.
  const [precios, setPrecios] = useState<Record<number, string>>({})
  const [guardando, setGuardando] = useState(false)
  const { conCodigo, modalCodigo } = useConCodigo()

  const filas = pares.map((par) => {
    const propuesta = proponer(par, conIva)
    const editado = precios[par.indice]
    return { par, propuesta, precio: editado === undefined ? propuesta.precioSugerido : parsearPesos(editado) }
  })
  const elegidas = filas.filter((f) => marcadas.has(f.par.indice))
  const hayPrecioInvalido = elegidas.some((f) => !f.precio)

  const noEsEste = (par: Par) => {
    setPares(pares.filter((p) => p !== par))
    setSinProducto([...sinProducto, { fila: par.fila, indice: par.indice }])
    const nuevas = new Set(marcadas)
    nuevas.delete(par.indice)
    setMarcadas(nuevas)
  }

  const elegir = (producto: Producto) => {
    if (!eligiendo) return
    setPares([...pares, { ...eligiendo, producto, por: 'elegido' }])
    setSinProducto(sinProducto.filter((s) => s.indice !== eligiendo.indice))
    setMarcadas(new Set(marcadas).add(eligiendo.indice))
    setEligiendo(null)
  }

  const alternar = (indice: number) => {
    const nuevas = new Set(marcadas)
    if (!nuevas.delete(indice)) nuevas.add(indice)
    setMarcadas(nuevas)
  }

  const aplicar = async () => {
    setGuardando(true)
    for (const { par, propuesta, precio } of elegidas) {
      // Se relee el producto para no pisar lo que se haya cambiado de él mientras se revisaba.
      const actual = await db.productos.get(par.producto.id)
      if (!actual || !precio) continue
      const { id, stock: _stock, ...datos } = actual
      // Lo que se confirmó a mano se recuerda: la próxima lista lo cruza por este nombre, sin adivinar.
      const nombres = par.por === 'nombre' || par.por === 'elegido' ? conNombreRecordado(actual, par.fila.descripcion) : actual.nombres_en_listas
      await guardarProducto(id, { ...datos, costo: propuesta.costoNuevo, precio_venta: precio, nombres_en_listas: nombres })
    }
    alTerminar(elegidas.length)
  }

  return (
    <>
      <p className="text-sm text-tenue">
        {leidas} productos en la lista · <span className="text-tinta">{pares.length} en tu inventario</span>
        {sinProducto.length > 0 && ` · ${sinProducto.length} sin cargar`}
      </p>

      {pares.length === 0 ? (
        <div className="animate-sube text-tenue">
          <p className="font-display text-[28px] leading-tight text-tinta-suave">Ningún producto de la lista está en tu inventario.</p>
          <p className="mt-1">Fijate que los códigos de barras estén cargados, o elegí abajo cuál es cada uno.</p>
        </div>
      ) : (
        <ul className="flex flex-col">
          {filas.map(({ par, propuesta, precio }, i) => (
            <FilaRevision
              key={par.indice}
              par={par}
              costoNuevo={propuesta.costoNuevo}
              rara={propuesta.rara}
              textoPrecio={precios[par.indice] ?? centavosATexto(propuesta.precioSugerido)}
              precio={precio}
              marcada={marcadas.has(par.indice)}
              indice={i}
              alMarcar={() => alternar(par.indice)}
              alDescartar={par.por === 'nombre' || par.por === 'elegido' ? () => noEsEste(par) : null}
              alCambiarPrecio={(texto) => setPrecios({ ...precios, [par.indice]: texto })}
            />
          ))}
        </ul>
      )}

      {sinProducto.length > 0 && (
        <div className="flex flex-col gap-2 pt-2">
          <h2 className="font-display text-[28px] leading-tight">No están en tu inventario</h2>
          <p className="text-sm text-tenue">No se cambia nada de estos. Si alguno es tuyo con otro nombre, elegilo: la próxima lista lo cruza sola.</p>
          <ul className="flex flex-col text-sm">
            {sinProducto.map(({ fila, indice }) => (
              <li key={indice} className="flex items-baseline gap-2.5 py-1.5">
                <span className="min-w-0 shrink truncate text-tinta-suave">{fila.descripcion}</span>
                <span aria-hidden="true" className="puntos" />
                <span className="shrink-0 font-mono text-tenue">{formatearPesosCorto(Math.round(fila.precio * 100))}</span>
                <button type="button" onClick={() => setEligiendo({ fila, indice })} className={`${accionChica} min-h-9 shrink-0 text-acento!`}>
                  Es…
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {pares.length > 0 && (
        <div className="papel sticky bottom-0 mt-8 mb-0! flex items-center gap-4 px-5 pt-3 pb-4 after:top-auto after:bottom-full after:rotate-180">
          <button type="button" onClick={() => setConIva(!conIva)} aria-pressed={conIva} className={claseChip(conIva)}>
            {conIva && <IconoTilde tamano={15} />}
            Sumar IVA
          </button>
          <span className="hidden grow text-sm text-tenue sm:block">
            {conIva ? 'Al costo se le suma el 21%: la lista no trae IVA' : 'Los precios de la lista ya traen IVA'}
          </span>
          <button
            type="button"
            disabled={elegidas.length === 0 || hayPrecioInvalido || guardando}
            onClick={() =>
              conCodigo({
                titulo: 'Actualizar precios',
                detalle: `Se cambian el costo y el precio de venta de ${elegidas.length} productos.`,
                accion: () => void aplicar(),
              })
            }
            className="sello -mt-12 ml-auto h-[116px] w-[116px] shrink-0"
          >
            <span className="font-display text-[21px] leading-none italic">{guardando ? 'Guardando' : 'Actualizar'}</span>{' '}
            <span className="mt-1 font-mono text-[10px] font-semibold tracking-[0.08em]">
              {elegidas.length} {elegidas.length === 1 ? 'PRODUCTO' : 'PRODUCTOS'}
            </span>
          </button>
        </div>
      )}
      {eligiendo && (
        <ElegirProducto
          titulo="¿Cuál de tus productos es?"
          sugerencia={eligiendo.fila.descripcion}
          excluir={new Set(pares.map((p) => p.producto.id))}
          alElegir={elegir}
          alCerrar={() => setEligiendo(null)}
        />
      )}
      {modalCodigo}
    </>
  )
}

interface FilaRevisionProps {
  par: Par
  costoNuevo: number
  rara: boolean
  textoPrecio: string
  precio: number | null
  marcada: boolean
  indice: number
  alMarcar: () => void
  alDescartar: (() => void) | null
  alCambiarPrecio: (texto: string) => void
}

function variacion(nuevo: number, viejo: number | null): string | null {
  if (!viejo) return null
  const porcentaje = Math.round((nuevo / viejo - 1) * 100)
  return porcentaje === 0 ? 'igual' : `${porcentaje > 0 ? '+' : ''}${porcentaje}%`
}

const ORIGEN: Record<Par['por'], { texto: string; color: string }> = {
  codigo: { texto: 'Por código', color: 'text-acento' },
  recordado: { texto: 'Ya confirmado', color: 'text-acento' },
  nombre: { texto: 'Nombre parecido', color: 'text-manteca' },
  elegido: { texto: 'Elegido por vos', color: 'text-tenue' },
}

function FilaRevision({ par, costoNuevo, rara, textoPrecio, precio, marcada, indice, alMarcar, alDescartar, alCambiarPrecio }: FilaRevisionProps) {
  const { producto, fila } = par
  const margen = precio && costoNuevo ? Math.round((precio / costoNuevo - 1) * 100) : null
  const animada = indice < 20

  return (
    <li
      className={`grid grid-cols-[auto_1fr] items-start gap-x-4 gap-y-3 py-4 transition sm:grid-cols-[auto_1fr_300px] ${marcada ? '' : 'text-tenue'} ${animada ? 'animate-sube' : ''}`}
      style={animada ? { animationDelay: `${indice * 30}ms` } : undefined}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={marcada}
        aria-label={`Actualizar ${producto.nombre}`}
        onClick={alMarcar}
        className={`flex h-8 w-8 items-center justify-center rounded-full transition ${marcada ? '-rotate-12 animate-sella bg-sello text-sello-tinta' : 'border-2 border-dashed border-linea text-transparent hover:text-apagado'}`}
      >
        <IconoTilde tamano={15} />
      </button>

      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <p className={`break-words ${marcada ? 'font-display text-[22px] leading-tight' : 'font-semibold'}`}>{producto.nombre}</p>
          <span className={`${rotulo} ${ORIGEN[par.por].color}`}>{ORIGEN[par.por].texto}</span>
          {alDescartar && (
            <button type="button" onClick={alDescartar} className="text-xs text-tenue underline underline-offset-4 hover:text-tinta">
              No es este
            </button>
          )}
        </div>
        <p className="truncate text-sm text-tenue">
          En la lista: {fila.descripcion} · {formatearPesosCorto(Math.round(fila.precio * 100))}
          {fila.unidades && ` la caja de ${fila.unidades}`}
        </p>
        {rara && <p className="mt-1 text-sm text-error">El costo cambia más del doble: fijate si el precio es por caja o por unidad.</p>}
      </div>

      <div className="col-start-2 grid grid-cols-2 gap-3 sm:col-start-auto">
        <div>
          <span className={`${rotulo} text-apagado`}>Costo</span>
          <p className="text-sm text-tenue">{producto.costo === null ? 'sin cargar' : formatearPesosCorto(producto.costo)}</p>
          <p className="font-mono">
            {formatearPesosCorto(costoNuevo)} <span className="text-xs font-semibold text-tenue">{variacion(costoNuevo, producto.costo)}</span>
          </p>
        </div>
        <label>
          <span className={`${rotulo} text-apagado`}>Precio</span>
          <p className="text-sm text-tenue">antes {formatearPesosCorto(producto.precio_venta)}</p>
          <InputPesos
            valor={textoPrecio}
            alCambiar={alCambiarPrecio}
            error={marcada && !precio}
            aria-label={`Precio nuevo de ${producto.nombre}`}
            className="mt-0.5 py-1.5 font-mono"
          />
          {margen !== null && <span className="mt-0.5 block text-xs text-apagado">margen {margen}%</span>}
        </label>
      </div>
    </li>
  )
}

function Listo({ cantidad, alLeerOtra }: { cantidad: number; alLeerOtra: () => void }) {
  return (
    <div className="flex animate-sube flex-col items-center gap-3 py-12 text-center">
      <span className="flex h-14 w-14 animate-pop items-center justify-center rounded-full bg-ok text-lateral">
        <IconoTilde tamano={28} />
      </span>
      <p className="font-display text-[40px] leading-tight">
        {cantidad === 1 ? 'Se actualizó 1 producto' : `Se actualizaron ${cantidad} productos`}
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-x-8">
        <Link to="/inventario" className={accionChica}>
          ← Volver a Stock
        </Link>
        <button type="button" onClick={alLeerOtra} className={accionChica}>
          Leer otra lista
        </button>
      </div>
    </div>
  )
}
