import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Campo } from '../components/Campos'
import { ElegirUso } from '../components/cuenta/FilaOpcion'
import { ESTILO_USO } from '../components/cuenta/estiloUso'
import { VistaTicket } from '../components/ticket/VistaTicket'
import { camaraDisponible } from '../lib/camara'
import { cambiarEsteDispositivo, listarDispositivos, useEsteDispositivo, type Dispositivo, type Uso } from '../lib/dispositivo'
import { claseInput } from '../lib/estilos'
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
