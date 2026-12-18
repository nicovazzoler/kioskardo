import { useState, type FormEvent } from 'react'
import { BotonGoogle } from '../components/cuenta/BotonGoogle'
import { Campo } from '../components/Campos'
import { ErrorApi } from '../lib/api'
import { useConfig } from '../lib/config'
import { cambiarBaja, crearLocal, listarLocalesDelSistema, type LocalDelSistema } from '../lib/cuenta'
import { botonPrimario, claseInput } from '../lib/estilos'
import { cuandoSeUso } from '../lib/fechas'

// Panel para los emails de ADMIN_EMAILS: dar de alta locales e invitar a sus dueños.
export function SistemaPage() {
  const config = useConfig()
  const [credencial, setCredencial] = useState<string | null>(null)
  const [locales, setLocales] = useState<LocalDelSistema[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const entrar = async (nueva: string) => {
    setError(null)
    try {
      setLocales(await listarLocalesDelSistema(nueva))
      setCredencial(nueva)
    } catch (e) {
      setError(mensajeDeError(e))
    }
  }

  const vencida = () => {
    setCredencial(null)
    setError('Pasó mucho tiempo desde que entraste. Entrá de nuevo.')
  }

  return (
    <div className="flex min-h-full flex-col">
      <header className="flex items-center gap-3 px-4 py-4 md:px-7">
        <img src="/logo.svg" alt="" className="size-8" />
        <span className="text-xl font-extrabold tracking-tight">Kioskardo</span>
        <span className="rounded-full bg-acento/12 px-2.5 py-1 text-xs font-bold text-acento">Sistema</span>
      </header>
      {credencial && locales ? (
        <div className="flex flex-1 flex-col lg:flex-row">
          <main className="flex min-w-0 flex-1 flex-col gap-5 px-4 pb-8 md:px-7">
            <ListaLocales
              locales={locales}
              alCambiarBaja={async (local) => {
                setError(null)
                try {
                  const nuevo = await cambiarBaja(credencial, local.id, !local.de_baja_en)
                  setLocales(locales.map((l) => (l.id === nuevo.id ? nuevo : l)))
                } catch (e) {
                  if (e instanceof ErrorApi && e.status === 401) vencida()
                  else setError(mensajeDeError(e))
                }
              }}
            />
            {error && <p className="text-sm text-error">{error}</p>}
          </main>
          <aside className="bg-panel p-6 lg:w-[360px] lg:shrink-0">
            <NuevoLocal credencial={credencial} alCrear={(local) => setLocales([local, ...locales])} alVencer={vencida} />
          </aside>
        </div>
      ) : (
        <main className="flex flex-1 items-center justify-center p-6">
          <div className="flex w-full max-w-sm animate-sube flex-col items-center gap-5 rounded-[24px] bg-panel p-8 text-center">
            <h1 className="text-[28px] font-extrabold tracking-tight">Panel del sistema</h1>
            <p className="text-sm text-tenue">Para dar de alta locales e invitar a sus dueños.</p>
            {config?.google_client_id ? (
              <BotonGoogle clientId={config.google_client_id} alEntrar={entrar} />
            ) : (
              config !== undefined && <p className="text-tenue">Este servidor no tiene configurado el ingreso con Google.</p>
            )}
            {error && <p className="text-sm text-error">{error}</p>}
          </div>
        </main>
      )}
    </div>
  )
}

function mensajeDeError(e: unknown): string {
  if (e instanceof ErrorApi && e.status === 403) return 'Esta cuenta no es admin del sistema.'
  if (e instanceof ErrorApi && e.status === 401) return 'Google no confirmó la cuenta. Probá de nuevo.'
  return 'No hay conexión con el servidor.'
}

interface PropsListaLocales {
  locales: LocalDelSistema[]
  alCambiarBaja: (local: LocalDelSistema) => Promise<void>
}

function ListaLocales({ locales, alCambiarBaja }: PropsListaLocales) {
  const [confirmando, setConfirmando] = useState<string | null>(null)
  const deBaja = locales.filter((l) => l.de_baja_en).length
  const activos = locales.length - deBaja

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-extrabold tracking-tight">Locales</h1>
          <p className="text-sm text-tenue">Todos los comercios de este servidor</p>
        </div>
        <div className="flex gap-2">
          <Numero nombre="Activos" valor={activos} />
          {deBaja > 0 && <Numero nombre="De baja" valor={deBaja} />}
          <Numero nombre="Dispositivos" valor={locales.reduce((suma, l) => suma + l.dispositivos, 0)} />
        </div>
      </div>

      <div>
        <div className="hidden grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_60px_110px_130px] gap-4 px-3.5 pb-2 text-xs text-apagado md:grid">
          <span>Local</span>
          <span>Dueño</span>
          <span className="text-right">Disp.</span>
          <span>Último uso</span>
          <span />
        </div>
        <ul className="flex flex-col gap-1">
          {locales.map((local, indice) => (
            <li
              key={local.id}
              style={{ animationDelay: `${Math.min(indice, 20) * 30}ms` }}
              className={`grid animate-sube grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 rounded-xl px-3.5 py-3 hover:bg-tarjeta md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_60px_110px_130px] ${
                local.de_baja_en ? 'text-apagado' : ''
              }`}
            >
              <span className="flex min-w-0 items-center gap-3">
                <span className={`h-[30px] w-1 shrink-0 rounded-full ${local.de_baja_en ? 'bg-borde' : 'bg-acento'}`} />
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{local.nombre}</span>
                  {local.direccion && <span className="block truncate text-sm text-tenue">{local.direccion}</span>}
                </span>
              </span>
              <span className="col-start-1 min-w-0 pl-4 text-sm md:col-start-auto md:pl-0">
                {local.duenios.map((email) => (
                  <span key={email} className="block truncate">
                    {email}
                  </span>
                ))}
                {local.invitados.map((email) => (
                  <span key={email} className="block truncate text-tenue">
                    {email} · invitado
                  </span>
                ))}
              </span>
              <span className="hidden text-right font-semibold md:block">{local.dispositivos}</span>
              <span className="hidden text-sm whitespace-nowrap text-tenue md:block">{local.de_baja_en ? 'de baja' : local.usado_en ? cuandoSeUso(local.usado_en) : 'nunca'}</span>
              <span className="col-start-2 row-span-2 row-start-1 text-right text-sm whitespace-nowrap md:col-start-auto md:row-span-1 md:row-start-auto">
                {local.de_baja_en ? (
                  <button onClick={() => void alCambiarBaja(local)} className="h-9 rounded-full bg-elevado px-3.5 font-semibold text-tinta hover:bg-borde">
                    Reactivar
                  </button>
                ) : confirmando === local.id ? (
                  <span className="flex justify-end gap-1.5">
                    <button onClick={() => setConfirmando(null)} className="h-9 rounded-full px-3 text-tenue hover:bg-elevado hover:text-tinta">
                      Cancelar
                    </button>
                    <button onClick={() => void alCambiarBaja(local).then(() => setConfirmando(null))} className="h-9 rounded-full bg-error px-3 font-bold text-fondo">
                      Dar de baja
                    </button>
                  </span>
                ) : (
                  <button onClick={() => setConfirmando(local.id)} className="h-9 rounded-full px-3 font-semibold text-tenue hover:bg-elevado hover:text-tinta">
                    Dar de baja
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <p className="text-xs text-apagado">
        De baja, sus dispositivos suben lo que vendieron sin conexión y después piden entrar, y sus cuentas ya no lo ven. Los datos quedan: se puede
        reactivar.
      </p>
    </div>
  )
}

function Numero({ nombre, valor }: { nombre: string; valor: number }) {
  return (
    <div className="rounded-xl bg-tarjeta px-4 py-2">
      <span className="block text-xs text-tenue">{nombre}</span>
      <span className="block text-xl font-extrabold">{valor}</span>
    </div>
  )
}

interface PropsNuevoLocal {
  credencial: string
  alCrear: (local: LocalDelSistema) => void
  alVencer: () => void
}

function NuevoLocal({ credencial, alCrear, alVencer }: PropsNuevoLocal) {
  const [nombre, setNombre] = useState('')
  const [direccion, setDireccion] = useState('')
  const [email, setEmail] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const crear = async (evento: FormEvent) => {
    evento.preventDefault()
    setEnviando(true)
    setError(null)
    try {
      alCrear(await crearLocal(credencial, { nombre: nombre.trim(), direccion: direccion.trim() || null, email_duenio: email.trim() }))
      setNombre('')
      setDireccion('')
      setEmail('')
    } catch (e) {
      if (e instanceof ErrorApi && e.status === 401) return alVencer()
      setError(e instanceof ErrorApi && e.status === 422 ? 'Revisá el email del dueño.' : mensajeDeError(e))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={crear} className="flex flex-col gap-4 lg:sticky lg:top-6">
      <h2 className="text-[22px] font-extrabold tracking-tight">Nuevo local</h2>
      <Campo etiqueta="Nombre del local">
        <input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={120} placeholder="Ej: Kiosco La Esquina" className={claseInput()} />
      </Campo>
      <Campo etiqueta="Dirección (opcional)">
        <input value={direccion} onChange={(e) => setDireccion(e.target.value)} maxLength={200} className={claseInput()} />
      </Campo>
      <Campo etiqueta="Email de Google del dueño">
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={claseInput()} />
      </Campo>
      <p className="text-sm text-tenue">El dueño entra con Google usando ese email y ya lo tiene.</p>
      {error && <p className="text-sm text-error">{error}</p>}
      <button type="submit" disabled={!nombre.trim() || !email.trim() || enviando} className={`${botonPrimario} h-12`}>
        Crear el local
      </button>
    </form>
  )
}
