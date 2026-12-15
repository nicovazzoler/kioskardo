import { useEffect, useState, type FormEvent } from 'react'
import { ErrorApi, extraerMensaje } from '../../lib/api'
import { useConfig } from '../../lib/config'
import { useEsteDispositivo } from '../../lib/dispositivo'
import { claseInput } from '../../lib/estilos'
import { Avatar } from '../Avatar'
import { listarMiembros, quitarEncargado, sumarEncargado, type Miembro } from '../../lib/miembros'
import { BotonGoogle } from '../cuenta/BotonGoogle'

export function ListaEncargados({ local }: { local: string }) {
  const config = useConfig()
  const dispositivo = useEsteDispositivo()
  const [miembros, setMiembros] = useState<Miembro[] | null>(null)
  const [credencial, setCredencial] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirmando, setConfirmando] = useState<string | null>(null)

  useEffect(() => {
    listarMiembros().then(setMiembros, () => setError('Para ver los encargados hace falta internet.'))
  }, [])

  // Un 403 es una credencial vencida o de alguien que no es dueño: se vuelve a pedir Google.
  const cambiar = async (accion: (credencial: string) => Promise<Miembro[]>): Promise<boolean> => {
    if (!credencial) return false
    setError(null)
    try {
      setMiembros(await accion(credencial))
      return true
    } catch (e) {
      if (e instanceof ErrorApi && e.status === 403) setCredencial(null)
      setError(e instanceof ErrorApi ? extraerMensaje(e) : 'No hay conexión con el servidor.')
      return false
    }
  }

  const habilitado = !!credencial

  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="text-lg font-extrabold tracking-tight">Encargados</h2>
        <p className="text-sm text-tenue">
          Entran con su cuenta de Google y pueden todo en {local}, menos sumar o quitar encargados.
        </p>
      </div>

      <ul className="flex flex-col gap-1.5">
        {miembros?.map((m) => (
          <li key={m.email} className="flex min-h-14 items-center gap-3 rounded-xl bg-tarjeta px-3 py-2">
            <Avatar id={m.email} nombre={m.nombre ?? m.email} tamano={34} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{m.nombre ?? m.email}</p>
              {m.nombre && <p className="truncate text-sm text-tenue">{m.email}</p>}
            </div>
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
                m.rol === 'duenio' ? 'bg-acento text-fondo' : m.pendiente ? 'bg-manteca/12 text-manteca' : 'bg-elevado text-tinta-suave'
              }`}
            >
              {m.rol === 'duenio' ? 'Dueño' : m.pendiente ? 'Invitado' : 'Encargado'}
            </span>
            {habilitado && m.rol === 'encargado' &&
              (confirmando === m.email ? (
                <div className="flex shrink-0 gap-1.5 text-sm">
                  <button onClick={() => setConfirmando(null)} className="h-9 rounded-full px-3 text-tenue hover:bg-elevado hover:text-tinta">
                    Cancelar
                  </button>
                  <button
                    onClick={() => void cambiar((c) => quitarEncargado(c, m.email)).then(() => setConfirmando(null))}
                    className="h-9 rounded-full bg-error px-3 font-bold text-fondo"
                  >
                    Sí, quitar
                  </button>
                </div>
              ) : (
                <button onClick={() => setConfirmando(m.email)} className="h-9 shrink-0 rounded-full px-3 text-sm font-semibold text-tenue hover:bg-elevado hover:text-tinta">
                  Quitar
                </button>
              ))}
          </li>
        ))}
      </ul>

      {error && <p className="text-sm text-error">{error}</p>}

      {dispositivo?.uso !== 'personal' ? (
        <p className="text-sm text-tenue">
          Se suman y se quitan desde tu celular, vinculado como «Mi celular». En un dispositivo compartido, tu sesión de Google quedaría abierta para
          cualquiera.
        </p>
      ) : habilitado ? (
        <SumarEncargado alSumar={(email) => cambiar((c) => sumarEncargado(c, email))} />
      ) : (
        config?.google_client_id && (
          <div className="space-y-3">
            <p className="text-sm text-tenue">Para sumar o quitar encargados, confirmá que sos el dueño:</p>
            <BotonGoogle clientId={config.google_client_id} alEntrar={setCredencial} />
          </div>
        )
      )}
      <p className="text-xs text-apagado">Quitar a un encargado no desvincula los dispositivos que vinculó: eso se hace en Dispositivos.</p>
    </section>
  )
}

function SumarEncargado({ alSumar }: { alSumar: (email: string) => Promise<boolean> }) {
  const [email, setEmail] = useState('')
  const [enviando, setEnviando] = useState(false)

  const sumar = async (evento: FormEvent) => {
    evento.preventDefault()
    setEnviando(true)
    if (await alSumar(email.trim())) setEmail('')
    setEnviando(false)
  }

  return (
    <form onSubmit={sumar} className="space-y-1.5">
      <div className="flex gap-2">
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email de Google del encargado" aria-label="Email de Google del encargado" className={claseInput()} />
        <button type="submit" disabled={!email.trim() || enviando} className="h-11 shrink-0 rounded-full bg-elevado px-5 text-sm font-bold hover:bg-borde disabled:opacity-40">
          Sumar
        </button>
      </div>
      <p className="text-sm text-tenue">Cuando entre con esa cuenta, ya va a tener el local.</p>
    </form>
  )
}
