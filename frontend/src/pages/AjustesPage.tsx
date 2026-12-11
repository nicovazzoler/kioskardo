import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Campo } from '../components/Campos'
import { ElegirUso } from '../components/cuenta/FilaOpcion'
import { IconoCamara, IconoPantalla } from '../components/Iconos'
import { VistaTicket } from '../components/ticket/VistaTicket'
import { camaraDisponible } from '../lib/camara'
import { cambiarEsteDispositivo, listarDispositivos, useEsteDispositivo, type Dispositivo, type Uso } from '../lib/dispositivo'
import { claseInput, claseOpcion, rotulo } from '../lib/estilos'
import { guardarColumnas, imprimir, leerColumnas, PAPELES } from '../lib/impresora'
import { useKiosko } from '../lib/kiosko'
import { armarTicket } from '../lib/ticket'
import { VENTA_DE_EJEMPLO } from '../lib/ventaDeEjemplo'

// Lo que depende de este dispositivo. Lo del negocio (datos del ticket, empleados, código) está en Admin.
export function AjustesPage() {
  const dispositivo = useEsteDispositivo()
  const kiosko = useKiosko()
  const vinculado = !!dispositivo

  useEffect(() => {
    if (vinculado) listarDispositivos().catch(() => {})
  }, [vinculado])

  return (
    <section className="mx-auto max-w-5xl p-4 md:p-6">
      <h1 className="font-display text-3xl font-semibold tracking-tight">Ajustes</h1>
      <p className="mt-1 text-sm text-tenue">
        De este dispositivo{kiosko ? ` · ${kiosko.nombre}` : ''}. Los datos del ticket se cambian en Admin.
      </p>
      {dispositivo ? (
        <EsteDispositivo key={dispositivo.id} dispositivo={dispositivo} />
      ) : (
        <>
          <Impresora />
          <OtrosDispositivos />
        </>
      )}
    </section>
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
    <>
      <div className="mt-5 space-y-4 border-t border-linea pt-5">
        <p className={`${rotulo} text-tenue`}>Este dispositivo es</p>
        <ElegirUso valor={dispositivo.uso} alCambiar={(uso) => void guardar({ uso })} />
        <div className="max-w-sm">
          <Campo etiqueta="Nombre" ayuda="Se desvincula desde Admin → Dispositivos, en este o en otro.">
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} onBlur={guardarNombre} maxLength={80} className={claseInput()} />
          </Campo>
        </div>
        {error && <p className="text-sm text-error">{error}</p>}
        {dispositivo.uso === 'pantalla' && (
          <Link to="/pantalla" className="inline-block font-semibold text-acento hover:text-tinta">
            Abrir la pantalla del cliente →
          </Link>
        )}
        {dispositivo.uso === 'escaner' &&
          (camaraDisponible ? (
            <Link to="/escaner" className="inline-block font-semibold text-acento hover:text-tinta">
              Abrir el escáner →
            </Link>
          ) : (
            <p className="text-sm text-apagado">El escáner necesita Chrome en Android.</p>
          ))}
      </div>
      {dispositivo.uso === 'caja' ? <Impresora /> : <p className="mt-6 text-sm text-tenue">La impresora se configura en la caja.</p>}
    </>
  )
}

function OtrosDispositivos() {
  return (
    <div className="mt-8 space-y-3 border-t border-linea pt-5">
      <div>
        <h2 className="font-display text-xl font-semibold tracking-tight">Usar este dispositivo como…</h2>
        <p className="mt-1 text-sm text-tenue">Se conecta en vivo con la caja abierta en la tablet. Los dos necesitan internet.</p>
      </div>
      <div className="grid sm:grid-cols-2 sm:gap-x-8">
        <Link to="/pantalla" className="flex gap-3 border-b border-linea py-3 text-tinta hover:text-acento">
          <IconoPantalla tamano={24} />
          <span>
            <span className="block font-semibold">Pantalla del cliente</span>
            <span className="block text-sm text-tenue">Muestra lo que se va cobrando, el total y el vuelto.</span>
          </span>
        </Link>
        {camaraDisponible ? (
          <Link to="/escaner" className="flex gap-3 border-b border-linea py-3 text-tinta hover:text-acento">
            <IconoCamara tamano={24} />
            <span>
              <span className="block font-semibold">Escáner para la caja</span>
              <span className="block text-sm text-tenue">Lee códigos con la cámara y los suma a la venta de la tablet.</span>
            </span>
          </Link>
        ) : (
          <div className="flex gap-3 border-b border-linea py-3 text-apagado">
            <IconoCamara tamano={24} />
            <span>
              <span className="block font-semibold">Escáner para la caja</span>
              <span className="block text-sm">Necesita Chrome en Android.</span>
            </span>
          </div>
        )}
      </div>
      <p className="text-xs text-tenue">Con la app instalada, también aparecen al mantener apretado su ícono.</p>
    </div>
  )
}

function Impresora() {
  const kiosko = useKiosko()
  const [columnas, setColumnas] = useState(leerColumnas)
  const lineas = armarTicket(VENTA_DE_EJEMPLO, kiosko ?? { nombre: 'Nombre del negocio', direccion: null, telefono: null, pie_ticket: null }, columnas)

  const elegirPapel = (nuevas: number) => {
    setColumnas(nuevas)
    guardarColumnas(nuevas)
  }

  return (
    <div className="mt-5 grid gap-8 border-t border-linea pt-5 md:grid-cols-[1fr_auto] md:items-start">
      <div className="space-y-4">
        <h2 className="font-display text-xl font-semibold tracking-tight">Impresora</h2>
        <Campo etiqueta="Ancho del papel" ayuda="Depende de la impresora que tenga vinculada este dispositivo." grupo>
          <div className="flex gap-6 border-b border-linea">
            {PAPELES.map((papel) => (
              <button
                key={papel.mm}
                type="button"
                onClick={() => elegirPapel(papel.columnas)}
                aria-pressed={columnas === papel.columnas}
                className={`h-11 ${claseOpcion(columnas === papel.columnas)}`}
              >
                {papel.mm} mm
              </button>
            ))}
          </div>
        </Campo>
        <button type="button" onClick={() => imprimir(lineas)} className="-ml-2 rounded-md px-2 py-2.5 font-semibold text-acento hover:bg-elevado">
          Imprimir prueba
        </button>
        <div className="text-sm text-tenue">
          <p className="font-medium text-tinta">Para conectar la impresora (una sola vez):</p>
          <ol className="mt-1 list-decimal space-y-1 pl-5">
            <li>Instalar “RawBT print service” desde Play Store.</li>
            <li>Vincular la impresora en Ajustes de Android → Bluetooth. Si pide PIN, probar 0000 o 1234.</li>
            <li>En RawBT, elegir esa impresora y el mismo ancho de papel que acá.</li>
            <li>Tocar “Imprimir prueba”. La primera vez Chrome pregunta con qué abrirlo: elegir RawBT y “Siempre”.</li>
          </ol>
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm font-medium text-tenue">Vista previa (venta de ejemplo)</p>
        <div className="overflow-x-auto rounded-sm bg-elevado py-5">
          <VistaTicket lineas={lineas} columnas={columnas} />
        </div>
      </div>
    </div>
  )
}
