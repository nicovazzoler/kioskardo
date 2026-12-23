import { useState, type FormEvent } from 'react'
import { BotonGoogle } from '../components/cuenta/BotonGoogle'
import { Campo } from '../components/Campos'
import { ErrorApi } from '../lib/api'
import { useConfig } from '../lib/config'
import {
  aprobarSolicitud,
  cambiarBaja,
  crearLocal,
  descartarSolicitud,
  listarLocalesDelSistema,
  listarSolicitudes,
  type LocalDelSistema,
  type SolicitudDelSistema,
} from '../lib/cuenta'
import { accionChica, botonPrimario, claseInput, escalon, rotulo } from '../lib/estilos'
import { cuandoFue, cuandoSeUso } from '../lib/fechas'

// Panel para los emails de ADMIN_EMAILS: dar de alta los locales pedidos, crear otros e invitar a sus dueños.
export function SistemaPage() {
  const config = useConfig()
  const [credencial, setCredencial] = useState<string | null>(null)
  const [locales, setLocales] = useState<LocalDelSistema[] | null>(null)
  const [solicitudes, setSolicitudes] = useState<SolicitudDelSistema[]>([])
  const [error, setError] = useState<string | null>(null)

  const entrar = async (nueva: string) => {
    setError(null)
    try {
      const [todos, pedidos] = await Promise.all([listarLocalesDelSistema(nueva), listarSolicitudes(nueva)])
      setLocales(todos)
      setSolicitudes(pedidos)
      setCredencial(nueva)
    } catch (e) {
      setError(mensajeDeError(e))
    }
  }

  const vencida = () => {
    setCredencial(null)
    setError('Pasó mucho tiempo desde que entraste. Entrá de nuevo.')
  }

  const fallo = (e: unknown) => {
    if (e instanceof ErrorApi && e.status === 401) vencida()
    else setError(mensajeDeError(e))
  }

  return (
    <div className="flex min-h-full flex-col">
      <header className="flex items-center gap-3 px-4 py-4 md:px-7">
        <img src="/logo.svg" alt="" className="size-8" />
        <span className="font-display text-[30px] leading-tight italic">Kioskardo</span>
        <span className="font-mono text-[11px] tracking-[0.08em] text-acento uppercase">Sistema</span>
      </header>
      {credencial && locales ? (
        <div className="flex flex-1 flex-col lg:flex-row">
          <main className="flex min-w-0 flex-1 flex-col gap-10 px-4 pb-8 md:px-7">
            {solicitudes.length > 0 && (
              <Pedidos
                solicitudes={solicitudes}
                alResolver={async (solicitud, aprobar) => {
                  setError(null)
                  try {
                    if (aprobar) {
                      const local = await aprobarSolicitud(credencial, solicitud.id)
                      setLocales([local, ...locales])
                    } else {
                      await descartarSolicitud(credencial, solicitud.id)
                    }
                    setSolicitudes(solicitudes.filter((s) => s.id !== solicitud.id))
                  } catch (e) {
                    fallo(e)
                  }
                }}
              />
            )}
            <ListaLocales
              locales={locales}
              alCambiarBaja={async (local) => {
                setError(null)
                try {
                  const nuevo = await cambiarBaja(credencial, local.id, !local.de_baja_en)
                  setLocales(locales.map((l) => (l.id === nuevo.id ? nuevo : l)))
                } catch (e) {
                  fallo(e)
                }
              }}
            />
            {error && <p className="text-sm text-error">{error}</p>}
          </main>
          <aside className="px-4 pb-8 md:px-7 lg:w-[380px] lg:shrink-0 lg:pt-1">
            <NuevoLocal credencial={credencial} alCrear={(local) => setLocales([local, ...locales])} alVencer={vencida} />
          </aside>
        </div>
      ) : (
        <main className="flex flex-1 items-center justify-center p-6 lg:gap-24 lg:px-16">
          <div className="flex w-full max-w-md animate-sube flex-col items-center gap-5 text-center lg:items-start lg:text-left">
            <h1 className="font-display text-5xl leading-none lg:text-[72px]">Panel del sistema</h1>
            <p className="text-tenue lg:text-[17px]">Para dar de alta los locales que piden y crear otros. Solo entran los emails de ADMIN_EMAILS.</p>
            {config?.google_client_id ? (
              <BotonGoogle clientId={config.google_client_id} alEntrar={entrar} />
            ) : (
              config !== undefined && <p className="text-tenue">Este servidor no tiene configurado el ingreso con Google.</p>
            )}
            {error && <p className="text-sm text-error">{error}</p>}
          </div>
          <QueSeHace />
        </main>
      )}
    </div>
  )
}

const TAREAS: [string, string][] = [
  ['Pedidos', 'Dar de alta o descartar los locales que pidieron las cuentas.'],
  ['Locales', 'Ver cuántos dispositivos usa cada uno; darlos de baja o reactivarlos.'],
  ['Nuevo local', 'Crearlo con el email del dueño: lo ve apenas entra con Google.'],
]

function QueSeHace() {
  return (
    <div aria-hidden="true" className="papel hidden w-[360px] shrink-0 rotate-[1.2deg] animate-sube px-7 pt-6 pb-12 lg:block">
      <p className="text-center font-mono text-[13px] font-semibold tracking-[0.12em]">ADENTRO</p>
      <div className="my-3 border-t-2 border-dashed border-papel-tenue/40" />
      <ul className="flex flex-col gap-4">
        {TAREAS.map(([titulo, detalle], indice) => (
          <li key={titulo} style={{ animationDelay: `${150 + indice * 70}ms` }} className="animate-entra">
            <p className="font-display text-[26px] leading-tight">{titulo}</p>
            <p className="text-sm text-tenue">{detalle}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

function mensajeDeError(e: unknown): string {
  if (e instanceof ErrorApi && e.status === 403) return 'Esta cuenta no es admin del sistema.'
  if (e instanceof ErrorApi && e.status === 401) return 'Google no confirmó la cuenta. Probá de nuevo.'
  return 'No hay conexión con el servidor.'
}

interface PropsPedidos {
  solicitudes: SolicitudDelSistema[]
  alResolver: (solicitud: SolicitudDelSistema, aprobar: boolean) => Promise<void>
}

function Pedidos({ solicitudes, alResolver }: PropsPedidos) {
  const [resolviendo, setResolviendo] = useState<string | null>(null)

  const resolver = async (solicitud: SolicitudDelSistema, aprobar: boolean) => {
    setResolviendo(solicitud.id)
    await alResolver(solicitud, aprobar)
    setResolviendo(null)
  }

  return (
    <section className="flex flex-col gap-3">
      <div>
        <h1 className="font-display text-[34px] leading-tight">
          Pedidos <span className="text-acento">{solicitudes.length}</span>
        </h1>
        <p className="text-sm text-tenue">Cuentas que pidieron abrir su local</p>
      </div>
      <ul className="flex flex-col gap-1">
        {solicitudes.map((solicitud) => (
          <li key={solicitud.id} className="flex animate-entra flex-wrap items-center gap-x-6 gap-y-1 rounded-lg px-3.5 py-3 hover:bg-elevado">
            <span className="min-w-0 flex-1 basis-60">
              <span className="block truncate font-display text-[22px] leading-tight">{solicitud.nombre}</span>
              {solicitud.direccion && <span className="block truncate text-sm text-tenue">{solicitud.direccion}</span>}
            </span>
            <span className="min-w-0 flex-1 basis-60 text-sm">
              <span className="block truncate">{solicitud.persona}</span>
              <span className="block truncate text-tenue">{solicitud.email}</span>
            </span>
            <span className={`${rotulo} text-apagado`}>{cuandoFue(solicitud.creado_en)}</span>
            <span className="flex gap-5 text-sm whitespace-nowrap">
              <button onClick={() => void resolver(solicitud, false)} disabled={resolviendo === solicitud.id} className={accionChica}>
                Descartar
              </button>
              <button onClick={() => void resolver(solicitud, true)} disabled={resolviendo === solicitud.id} className={`${accionChica} text-acento!`}>
                Dar de alta
              </button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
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
          <h1 className="font-display text-[34px] leading-tight">Locales</h1>
          <p className="text-sm text-tenue">Todos los comercios de este servidor</p>
        </div>
        <div className="flex gap-8">
          <Numero nombre="Activos" valor={activos} />
          {deBaja > 0 && <Numero nombre="De baja" valor={deBaja} />}
          <Numero nombre="Dispositivos" valor={locales.reduce((suma, l) => suma + l.dispositivos, 0)} />
        </div>
      </div>

      <div>
        <div className="hidden grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_60px_110px_130px] gap-4 px-3.5 pb-2 font-mono text-[11px] tracking-[0.08em] text-apagado uppercase md:grid">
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
              style={escalon(indice)}
              className={`grid animate-sube grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 rounded-lg px-3.5 py-3 hover:bg-elevado md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_60px_110px_130px] ${
                local.de_baja_en ? 'text-apagado' : ''
              }`}
            >
              <span className="flex min-w-0 items-center gap-3">
                <span className={`h-[30px] w-1 shrink-0 rounded-full ${local.de_baja_en ? 'bg-borde' : 'bg-acento'}`} />
                <span className="min-w-0">
                  <span className="block truncate font-display text-[22px] leading-tight">{local.nombre}</span>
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
              <span className="hidden text-right font-mono md:block">{local.dispositivos}</span>
              <span className="hidden text-sm whitespace-nowrap text-tenue md:block">{local.de_baja_en ? 'de baja' : local.usado_en ? cuandoSeUso(local.usado_en) : 'nunca'}</span>
              <span className="col-start-2 row-span-2 row-start-1 text-right text-sm whitespace-nowrap md:col-start-auto md:row-span-1 md:row-start-auto">
                {local.de_baja_en ? (
                  <button onClick={() => void alCambiarBaja(local)} className={`${accionChica} text-acento!`}>
                    Reactivar
                  </button>
                ) : confirmando === local.id ? (
                  <span className="flex justify-end gap-4">
                    <button onClick={() => setConfirmando(null)} className={accionChica}>
                      Cancelar
                    </button>
                    <button onClick={() => void alCambiarBaja(local).then(() => setConfirmando(null))} className={`${accionChica} text-error!`}>
                      Dar de baja
                    </button>
                  </span>
                ) : (
                  <button onClick={() => setConfirmando(local.id)} className={accionChica}>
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
    <div>
      <span className="block font-mono text-[11px] tracking-[0.08em] text-tenue uppercase">{nombre}</span>
      <span className="block font-display text-[40px] leading-none">{valor}</span>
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
    <form onSubmit={crear} className="papel flex rotate-[0.6deg] flex-col gap-4 px-6 pt-5 pb-7 lg:sticky lg:top-6">
      <h2 className="font-display text-[34px] leading-tight">Nuevo local</h2>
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
