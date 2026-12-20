import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Campo } from '../components/Campos'
import { ElegirUso } from '../components/cuenta/FilaOpcion'
import { ESTILO_USO } from '../components/cuenta/estiloUso'
import { VistaTicket } from '../components/ticket/VistaTicket'
import { camaraDisponible } from '../lib/camara'
import { cambiarEsteDispositivo, listarDispositivos, useEsteDispositivo, type Dispositivo, type Uso } from '../lib/dispositivo'
import { botonSecundario, claseInput } from '../lib/estilos'
import { ErrorGemini, guardarClaveGemini, listarModelos, useClaveGemini } from '../lib/gemini'
import { guardarColumnas, imprimir, leerColumnas, PAPELES } from '../lib/impresora'
import { useKiosko } from '../lib/kiosko'
import { armarTicket } from '../lib/ticket'
import { VENTA_DE_EJEMPLO } from '../lib/ventaDeEjemplo'

// Lo que depende de este dispositivo. Lo del negocio (datos del ticket, empleados, código) está en Admin.
export function AjustesPage() {
  const dispositivo = useEsteDispositivo()
  const kiosko = useKiosko()
  const vinculado = !!dispositivo
  const esCaja = !dispositivo || dispositivo.uso === 'caja'
  const [columnas, setColumnas] = useState(leerColumnas)

  useEffect(() => {
    if (vinculado) listarDispositivos().catch(() => {})
  }, [vinculado])

  return (
    <div className="flex min-h-full">
      <section className="flex min-w-0 flex-1 flex-col gap-7 px-4 py-5 md:px-7 md:py-6">
        <div>
          <h1 className="text-[26px] font-extrabold tracking-tight">Ajustes</h1>
          <p className="text-sm text-tenue">
            De este dispositivo{kiosko ? ` · ${kiosko.nombre}` : ''}. Los datos del ticket se cambian en Admin.
          </p>
        </div>
        {dispositivo ? <EsteDispositivo key={dispositivo.id} dispositivo={dispositivo} /> : <OtrosDispositivos />}
        {esCaja && <Impresora columnas={columnas} alCambiar={setColumnas} />}
        {esCaja && <ListasConIa />}
        {esCaja && (
          <div className="lg:hidden">
            <VistaPrevia columnas={columnas} />
          </div>
        )}
      </section>

      <aside className="hidden w-[360px] shrink-0 bg-panel p-6 lg:block">
        <div className="sticky top-6">{dispositivo && dispositivo.uso !== 'caja' ? <OtroUso uso={dispositivo.uso} /> : <VistaPrevia columnas={columnas} />}</div>
      </aside>
    </div>
  )
}

function EsteDispositivo({ dispositivo }: { dispositivo: Dispositivo }) {
  const [nombre, setNombre] = useState(dispositivo.nombre)
  const [error, setError] = useState<string | null>(null)

  const guardar = async (cambios: { nombre?: string; uso?: Uso }) => {
    setError(null)
    try {
      await cambiarEsteDispositivo({ nombre: dispositivo.nombre, uso: dispositivo.uso, ...cambios })
    } catch {
      setError('Sin conexión: el cambio no se guardó.')
    }
  }

  const guardarNombre = () => {
    const limpio = nombre.trim()
    if (limpio && limpio !== dispositivo.nombre) void guardar({ nombre: limpio })
    else setNombre(dispositivo.nombre)
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2.5">
        <p className="text-sm font-bold text-tenue">Este dispositivo es</p>
        <ElegirUso valor={dispositivo.uso} alCambiar={(uso) => void guardar({ uso })} />
      </div>
      <div className="max-w-sm">
        <Campo etiqueta="Nombre" ayuda="Se desvincula desde Admin → Acceso, en este o en otro.">
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} onBlur={guardarNombre} maxLength={80} className={claseInput()} />
        </Campo>
      </div>
      {error && <p className="text-sm text-error">{error}</p>}
      {dispositivo.uso !== 'caja' && (
        <div className="lg:hidden">
          <OtroUso uso={dispositivo.uso} />
        </div>
      )}
    </div>
  )
}

const OTROS_USOS: Record<Exclude<Uso, 'caja'>, { titulo: string; detalle: string; destino: string; boton: string }> = {
  pantalla: { titulo: 'Es la pantalla del cliente', detalle: 'Se conecta en vivo con la caja abierta.', destino: '/pantalla', boton: 'Abrir la pantalla del cliente' },
  escaner: { titulo: 'Es el escáner de la caja', detalle: 'El escáner necesita Chrome en Android.', destino: '/escaner', boton: 'Abrir el escáner' },
  personal: { titulo: 'Es tu celular', detalle: 'Para ver Admin desde cualquier lado.', destino: '/admin', boton: 'Ir a Admin' },
}

// Para un dispositivo que no es la caja: a qué pantalla ir y por qué no hay impresora.
function OtroUso({ uso }: { uso: Exclude<Uso, 'caja'> }) {
  const estilo = ESTILO_USO[uso]
  const otro = OTROS_USOS[uso]
  return (
    <div className="flex flex-col items-start gap-2.5 rounded-[20px] bg-tarjeta p-5 lg:bg-transparent lg:p-0">
      <span className={`flex h-14 w-14 items-center justify-center rounded-2xl text-fondo ${estilo.color}`}>{estilo.icono}</span>
      <p className="text-lg font-extrabold">{otro.titulo}</p>
      <p className="text-sm text-tenue">La impresora se configura en la caja. {otro.detalle}</p>
      {uso === 'escaner' && !camaraDisponible ? null : (
        <Link to={otro.destino} className="mt-1 flex h-11 items-center rounded-full bg-elevado px-5 text-sm font-bold hover:bg-borde">
          {otro.boton}
        </Link>
      )}
    </div>
  )
}

function OtrosDispositivos() {
  return (
    <div className="flex flex-col gap-3">
      <div>
        <h2 className="text-lg font-extrabold tracking-tight">Usar este dispositivo como…</h2>
        <p className="text-sm text-tenue">Se conecta en vivo con la caja abierta en la tablet. Los dos necesitan internet.</p>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2">
        <AccesoUso uso="pantalla" titulo="Pantalla del cliente" detalle="Muestra lo que se va cobrando, el total y el vuelto." destino="/pantalla" />
        <AccesoUso
          uso="escaner"
          titulo="Escáner para la caja"
          detalle={camaraDisponible ? 'Lee códigos con la cámara y los suma a la venta de la tablet.' : 'Necesita Chrome en Android.'}
          destino={camaraDisponible ? '/escaner' : null}
        />
      </div>
      <p className="text-xs text-apagado">Con la app instalada, también aparecen al mantener apretado su ícono.</p>
    </div>
  )
}

function AccesoUso({ uso, titulo, detalle, destino }: { uso: Uso; titulo: string; detalle: string; destino: string | null }) {
  const estilo = ESTILO_USO[uso]
  const contenido = (
    <>
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-fondo ${estilo.color}`}>{estilo.icono}</span>
      <span className="min-w-0">
        <span className="block font-bold">{titulo}</span>
        <span className="block text-sm text-tenue">{detalle}</span>
      </span>
    </>
  )
  const clase = `flex items-center gap-3 rounded-[14px] p-3.5 ${estilo.suave}`
  return destino ? (
    <Link to={destino} className={`${clase} transition hover:-translate-y-0.5`}>
      {contenido}
    </Link>
  ) : (
    <div className={`${clase} opacity-60`}>{contenido}</div>
  )
}

function Impresora({ columnas, alCambiar }: { columnas: number; alCambiar: (columnas: number) => void }) {
  const kiosko = useKiosko()
  const lineas = armarTicket(VENTA_DE_EJEMPLO, kiosko ?? SIN_NEGOCIO, columnas)

  const elegirPapel = (nuevas: number) => {
    alCambiar(nuevas)
    guardarColumnas(nuevas)
  }

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-extrabold tracking-tight">Impresora</h2>
      <div className="flex flex-col gap-2">
        <p className="text-sm text-tenue">Ancho del papel</p>
        <div className="grid max-w-md grid-cols-2 gap-2.5">
          {PAPELES.map((papel) => {
            const elegido = columnas === papel.columnas
            return (
              <button
                key={papel.mm}
                type="button"
                onClick={() => elegirPapel(papel.columnas)}
                aria-pressed={elegido}
                className={`flex flex-col items-start rounded-[14px] px-4 py-3 text-left transition ${elegido ? 'bg-acento text-fondo' : 'bg-tarjeta hover:bg-elevado'}`}
              >
                <span className="text-xl font-extrabold">{papel.mm} mm</span>
                <span className={`text-xs ${elegido ? 'text-black/65' : 'text-tenue'}`}>{papel.columnas} letras por línea</span>
              </button>
            )
          })}
        </div>
        <p className="text-xs text-apagado">Depende de la impresora que tenga vinculada este dispositivo.</p>
      </div>
      <button type="button" onClick={() => imprimir(lineas)} className="h-11 self-start rounded-full bg-elevado px-5 text-sm font-bold hover:bg-borde">
        Imprimir prueba
      </button>
      <div className="rounded-[20px] bg-tarjeta p-5 text-sm text-tenue">
        <p className="font-bold text-tinta">Para conectar la impresora (una sola vez)</p>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5">
          <li>Instalar “RawBT print service” desde Play Store.</li>
          <li>Vincular la impresora en Ajustes de Android → Bluetooth. Si pide PIN, probar 0000 o 1234.</li>
          <li>En RawBT, elegir esa impresora y el mismo ancho de papel que acá.</li>
          <li>Tocar “Imprimir prueba”. La primera vez Chrome pregunta con qué abrirlo: elegir RawBT y “Siempre”.</li>
        </ol>
      </div>
    </div>
  )
}

type Prueba = { tipo: 'nada' } | { tipo: 'probando' } | { tipo: 'anda'; modelo: string } | { tipo: 'error'; mensaje: string }

function ListasConIa() {
  const clave = useClaveGemini()
  const [texto, setTexto] = useState('')
  const [prueba, setPrueba] = useState<Prueba>({ tipo: 'nada' })

  // Devuelve si la clave anda, para no guardar una que Gemini rechaza.
  const probar = async (aProbar: string) => {
    setPrueba({ tipo: 'probando' })
    try {
      const [modelo] = await listarModelos(aProbar)
      setPrueba({ tipo: 'anda', modelo })
      return true
    } catch (error) {
      setPrueba({ tipo: 'error', mensaje: error instanceof ErrorGemini ? error.message : 'No se pudo probar la clave' })
      return false
    }
  }

  const guardar = async () => {
    const limpia = texto.trim()
    if (!(await probar(limpia))) return
    guardarClaveGemini(limpia)
    setTexto('')
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-extrabold tracking-tight">Listas de precios con IA</h2>
        <p className="text-sm text-tenue">Para leer las listas de los proveedores con Google Gemini. La clave queda guardada solo en este dispositivo.</p>
      </div>

      {clave ? (
        <div className="flex max-w-md flex-wrap items-center gap-2 rounded-[14px] bg-tarjeta py-3 pr-3 pl-4">
          <div className="grow">
            <p className="text-sm font-bold">Clave cargada</p>
            <p className="font-mono text-sm text-tenue">····{clave.slice(-4)}</p>
          </div>
          <button type="button" onClick={() => probar(clave)} disabled={prueba.tipo === 'probando'} className="h-9 rounded-full bg-elevado px-4 text-sm font-bold hover:bg-borde disabled:opacity-40">
            Probar
          </button>
          <button
            type="button"
            onClick={() => {
              guardarClaveGemini(null)
              setPrueba({ tipo: 'nada' })
            }}
            className={`${botonSecundario} h-9 px-3 text-sm`}
          >
            Borrar
          </button>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void guardar()
          }}
          className="flex max-w-md gap-2"
        >
          <input
            type="password"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Pegá la clave acá"
            autoComplete="off"
            spellCheck={false}
            aria-label="Clave de Gemini"
            className={claseInput(prueba.tipo === 'error')}
          />
          <button type="submit" disabled={texto.trim().length < 20 || prueba.tipo === 'probando'} className="h-11 shrink-0 rounded-full bg-elevado px-5 text-sm font-bold hover:bg-borde disabled:opacity-40">
            Guardar
          </button>
        </form>
      )}

      {prueba.tipo === 'probando' && <p className="text-sm text-tenue">Probando la clave…</p>}
      {prueba.tipo === 'anda' && <p className="animate-pop text-sm font-semibold text-acento">Funciona · usa {prueba.modelo}</p>}
      {prueba.tipo === 'error' && <p className="text-sm text-error">{prueba.mensaje}</p>}

      <div className="rounded-[20px] bg-tarjeta p-5 text-sm text-tenue">
        <p className="font-bold text-tinta">Para sacar la clave (gratis, una sola vez)</p>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5">
          <li>
            Entrar a{' '}
            <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="font-semibold text-acento underline-offset-2 hover:underline">
              aistudio.google.com/apikey
            </a>{' '}
            con la cuenta de Google del negocio.
          </li>
          <li>Tocar “Create API key” (crear clave). Si pide un proyecto, crear uno con cualquier nombre.</li>
          <li>Copiar la clave y pegarla acá. No hace falta cargar una tarjeta.</li>
        </ol>
        <p className="mt-3 text-xs text-apagado">
          Con el plan gratis el cupo por día es limitado y Google puede usar lo que recibe para mejorar sus productos. Solo se le mandan
          las listas que se suben en Inventario.
        </p>
      </div>
    </div>
  )
}

const SIN_NEGOCIO = { nombre: 'Nombre del negocio', direccion: null, telefono: null, pie_ticket: null }

function VistaPrevia({ columnas }: { columnas: number }) {
  const kiosko = useKiosko()
  const lineas = armarTicket(VENTA_DE_EJEMPLO, kiosko ?? SIN_NEGOCIO, columnas)
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-extrabold tracking-tight">Así sale el ticket</h2>
        <p className="text-sm text-tenue">Con los datos del negocio de Admin</p>
      </div>
      <div className="overflow-x-auto rounded-xl bg-fondo py-5">
        <VistaTicket lineas={lineas} columnas={columnas} />
      </div>
    </div>
  )
}
