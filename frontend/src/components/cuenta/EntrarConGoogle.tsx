import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { ErrorApi } from '../../lib/api'
import { entrarConGoogle, vincularDispositivo, type Cuenta } from '../../lib/cuenta'
import { rutaDelUso, type Uso } from '../../lib/dispositivo'
import { botonPrimario, claseInput, rotulo } from '../../lib/estilos'
import { cargarGoogle } from '../../lib/google'
import { HayPendientes } from '../../lib/locales'
import { Campo } from '../Campos'
import { BotonGoogle } from './BotonGoogle'
import { ElegirUso, FilaOpcion } from './FilaOpcion'

interface Props {
  clientId: string
  alUsarClave?: () => void
}

interface Sesion {
  credencial: string
  cuenta: Cuenta
}

export function EntrarConGoogle({ clientId, alUsarClave }: Props) {
  const [sesion, setSesion] = useState<Sesion | null>(null)
  const [error, setError] = useState<string | null>(null)

  const entrar = async (credencial: string) => {
    setError(null)
    try {
      setSesion({ credencial, cuenta: await entrarConGoogle(credencial) })
    } catch (e) {
      setError(e instanceof ErrorApi && e.status === 401 ? 'Google no confirmó la cuenta. Probá de nuevo.' : 'No hay conexión con el servidor.')
    }
  }

  const salir = (mensaje: string | null = null) => {
    void cargarGoogle().then((google) => google.disableAutoSelect())
    setSesion(null)
    setError(mensaje)
  }

  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-fondo">
      {!sesion ? (
        <PantallaEntrar clientId={clientId} alEntrar={entrar} error={error} alUsarClave={alUsarClave} />
      ) : (
        <ConCuenta cuenta={sesion.cuenta} alSalir={() => salir()}>
          {sesion.cuenta.locales.length === 0 ? (
            <SinLocales cuenta={sesion.cuenta} />
          ) : (
            <ElegirLocal {...sesion} alVencer={() => salir('Pasó mucho tiempo desde que entraste. Entrá de nuevo.')} />
          )}
        </ConCuenta>
      )}
    </div>
  )
}

const VENTAJAS = ['Vende con o sin internet', 'Turnos y caja con arqueo', 'Stock al día escaneando']

function PantallaEntrar({ clientId, alEntrar, error, alUsarClave }: { clientId: string; alEntrar: (credencial: string) => void; error: string | null; alUsarClave?: () => void }) {
  return (
    <div className="flex min-h-full flex-col md:grid md:grid-cols-2">
      <div className="flex flex-col justify-between gap-8 border-b border-linea bg-lateral p-6 md:border-r md:border-b-0 md:p-10">
        <Logo />
        <div>
          <p className="font-display text-3xl font-semibold tracking-tight md:text-4xl">Punto de venta para kioscos y almacenes</p>
          <ol className="mt-6 hidden space-y-3 md:block">
            {VENTAJAS.map((ventaja, i) => (
              <li key={ventaja} className="flex gap-4 text-tinta-suave">
                <span className="font-display text-acento">{String(i + 1).padStart(2, '0')}</span>
                {ventaja}
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-sm space-y-5">
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-tight">Entrar</h1>
            <p className="mt-1 text-tenue">Para dueños y encargados.</p>
          </div>
          <BotonGoogle clientId={clientId} alEntrar={alEntrar} />
          {error && <p className="text-sm text-error">{error}</p>}
          <p className="border-t border-linea pt-5 text-sm text-tenue">
            Los empleados no entran acá: usan el dispositivo que el dueño ya dejó vinculado al local.
          </p>
          {alUsarClave && (
            <button onClick={alUsarClave} className="text-sm text-tenue underline underline-offset-4 hover:text-tinta">
              Entrar con la clave del kiosco
            </button>
          )}
          <p className="flex gap-3 text-xs text-apagado">
            <Link to="/privacidad" className="hover:text-tinta">
              Privacidad
            </Link>
            ·
            <Link to="/terminos" className="hover:text-tinta">
              Términos
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

function Logo() {
  return (
    <span className="flex items-center gap-2.5 font-display text-xl font-semibold tracking-tight">
      <img src="/logo.svg" alt="" className="size-8" />
      Kioskardo
    </span>
  )
}

function ConCuenta({ cuenta, alSalir, children }: { cuenta: Cuenta; alSalir: () => void; children: ReactNode }) {
  return (
    <div className="min-h-full">
      <header className="flex items-center justify-between gap-4 border-b border-linea px-4 py-3 md:px-6">
        <Logo />
        <div className="flex min-w-0 items-center gap-4 text-sm">
          <span className="hidden truncate text-tenue sm:block">
            {cuenta.usuario.nombre} · {cuenta.usuario.email}
          </span>
          <button onClick={alSalir} className="text-tenue underline underline-offset-4 hover:text-tinta">
            Salir
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-8 md:py-12">{children}</main>
    </div>
  )
}

function SinLocales({ cuenta }: { cuenta: Cuenta }) {
  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl font-semibold tracking-tight">Tu cuenta no tiene locales</h1>
      <p className="text-tinta-suave">
        Kioskardo se usa por invitación. Si ya te dieron el alta, fijate que sea con este email: <span className="font-semibold text-tinta">{cuenta.usuario.email}</span>.
      </p>
      {cuenta.admin && (
        <Link to="/sistema" className="inline-block font-semibold text-acento hover:text-tinta">
          Ir al panel del sistema →
        </Link>
      )}
    </div>
  )
}

function nombreSugerido(uso: Uso, persona: string): string {
  if (uso === 'personal') return `Celu de ${persona.split(' ')[0]}`
  return { caja: 'Caja', pantalla: 'Pantalla del cliente', escaner: 'Escáner' }[uso]
}

function ElegirLocal({ credencial, cuenta, alVencer }: Sesion & { alVencer: () => void }) {
  const [localId, setLocalId] = useState(cuenta.locales.length === 1 ? cuenta.locales[0].id : null)
  const [uso, setUso] = useState<Uso>('caja')
  const [nombre, setNombre] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const navegar = useNavigate()
  const local = cuenta.locales.find((l) => l.id === localId)
  const sugerido = nombreSugerido(uso, cuenta.usuario.nombre)

  const vincular = async (evento: FormEvent) => {
    evento.preventDefault()
    if (!local) return
    setEnviando(true)
    setError(null)
    try {
      await vincularDispositivo(credencial, local.id, nombre.trim() || sugerido, uso)
      navegar(rutaDelUso(uso))
    } catch (e) {
      if (e instanceof ErrorApi && e.status === 401) return alVencer()
      setError(e instanceof HayPendientes ? e.message : 'No hay conexión con el servidor.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={vincular} className="space-y-8">
      <div className="space-y-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">¿Qué local es este dispositivo?</h1>
          <p className="mt-1 text-tenue">Lo que se venda acá queda en el que elijas.</p>
        </div>
        <div className="space-y-2">
          {cuenta.locales.map((l) => (
            <FilaOpcion
              key={l.id}
              titulo={l.nombre}
              detalle={[l.direccion, `${l.dispositivos} ${l.dispositivos === 1 ? 'dispositivo' : 'dispositivos'}`].filter(Boolean).join(' · ')}
              elegida={l.id === localId}
              alElegir={() => setLocalId(l.id)}
            />
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <p className={`${rotulo} text-tenue`}>Este dispositivo va a ser</p>
        <ElegirUso valor={uso} alCambiar={setUso} />
      </div>

      <Campo etiqueta="Nombre del dispositivo" ayuda="Para reconocerlo en Admin → Dispositivos.">
        <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder={sugerido} maxLength={80} className={claseInput()} />
      </Campo>

      <div className="space-y-3">
        {error && <p className="text-sm text-error">{error}</p>}
        <button type="submit" disabled={!local || enviando} className={`${botonPrimario} w-full px-5 py-3 sm:w-auto`}>
          {local ? `Vincular a ${local.nombre}` : 'Elegí un local'}
        </button>
        <p className="text-sm text-tenue">El nombre y el uso se cambian después en Ajustes.</p>
      </div>
    </form>
  )
}
