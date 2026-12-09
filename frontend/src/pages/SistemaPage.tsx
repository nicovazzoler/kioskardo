import { useState, type FormEvent } from 'react'
import { BotonGoogle } from '../components/cuenta/BotonGoogle'
import { Campo } from '../components/Campos'
import { ErrorApi } from '../lib/api'
import { useConfig } from '../lib/config'
import { crearLocal, listarLocalesDelSistema, type LocalDelSistema } from '../lib/cuenta'
import { botonPrimario, claseInput, rotulo } from '../lib/estilos'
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

  return (
    <div className="min-h-full">
      <header className="flex items-center gap-3 border-b border-linea px-4 py-3 md:px-6">
        <img src="/logo.svg" alt="" className="size-8" />
        <span className="font-display text-xl font-semibold tracking-tight">Kioskardo</span>
        <span className={`${rotulo} text-ambar`}>Sistema</span>
      </header>
      <main className="mx-auto max-w-4xl space-y-8 px-4 py-8">
        {credencial && locales ? (
          <>
            <ListaLocales locales={locales} />
            <NuevoLocal
              credencial={credencial}
              alCrear={(local) => setLocales([...locales, local])}
              alVencer={() => {
                setCredencial(null)
                setError('Pasó mucho tiempo desde que entraste. Entrá de nuevo.')
              }}
            />
          </>
        ) : (
          <div className="max-w-sm space-y-5">
            <h1 className="font-display text-3xl font-semibold tracking-tight">Panel del sistema</h1>
            {config?.google_client_id ? (
              <BotonGoogle clientId={config.google_client_id} alEntrar={entrar} />
            ) : (
              config !== undefined && <p className="text-tenue">Este servidor no tiene configurado el ingreso con Google.</p>
            )}
            {error && <p className="text-sm text-error">{error}</p>}
          </div>
        )}
      </main>
    </div>
  )
}

function mensajeDeError(e: unknown): string {
  if (e instanceof ErrorApi && e.status === 403) return 'Esta cuenta no es admin del sistema.'
  if (e instanceof ErrorApi && e.status === 401) return 'Google no confirmó la cuenta. Probá de nuevo.'
  return 'No hay conexión con el servidor.'
}

function ListaLocales({ locales }: { locales: LocalDelSistema[] }) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">Locales</h1>
        <p className="mt-1 text-sm text-tenue">{locales.length === 1 ? '1 local' : `${locales.length} locales`}</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className={`${rotulo} text-tenue`}>
            <tr className="border-b border-linea">
              <th className="py-2 pr-4 font-bold">Local</th>
              <th className="py-2 pr-4 font-bold">Dueño</th>
              <th className="py-2 pr-4 text-right font-bold">Disp.</th>
              <th className="py-2 font-bold">Último uso</th>
            </tr>
          </thead>
          <tbody>
            {locales.map((local) => (
              <tr key={local.id} className="border-b border-linea align-top">
                <td className="py-3 pr-4">
                  <p className="font-semibold">{local.nombre}</p>
                  {local.direccion && <p className="text-sm text-tenue">{local.direccion}</p>}
                </td>
                <td className="py-3 pr-4 text-sm">
                  {local.duenios.map((email) => (
                    <p key={email}>{email}</p>
                  ))}
                  {local.invitados.map((email) => (
                    <p key={email} className="text-tenue">
                      {email} · invitado
                    </p>
                  ))}
                </td>
                <td className="py-3 pr-4 text-right tabular-nums">{local.dispositivos}</td>
                <td className="py-3 text-sm whitespace-nowrap text-tenue">{local.usado_en ? cuandoSeUso(local.usado_en) : 'nunca'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
    <form onSubmit={crear} className="max-w-md space-y-4 border-t border-linea pt-6">
      <div>
        <h2 className="font-display text-xl font-semibold tracking-tight">Nuevo local</h2>
        <p className="mt-1 text-sm text-tenue">El dueño entra con Google usando ese email y ya lo tiene.</p>
      </div>
      <Campo etiqueta="Nombre del local">
        <input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={120} className={claseInput()} />
      </Campo>
      <Campo etiqueta="Dirección (opcional)">
        <input value={direccion} onChange={(e) => setDireccion(e.target.value)} maxLength={200} className={claseInput()} />
      </Campo>
      <Campo etiqueta="Email de Google del dueño">
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={claseInput()} />
      </Campo>
      {error && <p className="text-sm text-error">{error}</p>}
      <button type="submit" disabled={!nombre.trim() || !email.trim() || enviando} className={`${botonPrimario} px-5 py-3`}>
        Crear el local
      </button>
    </form>
  )
}
