import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { ErrorApi, extraerMensaje } from '../../lib/api'
import { entrarConGoogle, pedirLocal, vincularDispositivo, type Cuenta } from '../../lib/cuenta'
import { rutaDelUso, type Uso } from '../../lib/dispositivo'
import { accionChica, botonPrimario, claseInput, rotulo } from '../../lib/estilos'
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
            <PedirLocal
              {...sesion}
              alResponder={(cuenta) => setSesion({ ...sesion, cuenta })}
              alVencer={() => salir('Pasó mucho tiempo desde que entraste. Entrá de nuevo.')}
            />
          ) : (
            <ElegirLocal {...sesion} alVencer={() => salir('Pasó mucho tiempo desde que entraste. Entrá de nuevo.')} />
          )}
        </ConCuenta>
      )}
    </div>
  )
}

// Decorado del costado: un ticket de muestra, como el que se arma al vender.
const MUESTRA: [string, string][] = [
  ['Gaseosa 500 ml', '$ 1.800'],
  ['Alfajor triple', '$ 1.300'],
  ['Yerba 500 g', '$ 3.400'],
  ['Chicles menta', '$ 700'],
  ['Leche entera 1 l', '$ 1.200'],
  ['Galletitas dulces', '$ 1.500'],
]

function PantallaEntrar({ clientId, alEntrar, error, alUsarClave }: { clientId: string; alEntrar: (credencial: string) => void; error: string | null; alUsarClave?: () => void }) {
  return (
    <div className="flex min-h-full">
      <Costado>
        <div className="relative">
          <TicketDeMuestra titulo="Kioskardo" />
          <span className="sello absolute -right-8 -bottom-6 h-[130px] w-[130px] animate-sella">
            <span className="font-display text-[32px] leading-none italic">Cobrar</span>
          </span>
        </div>
      </Costado>

      <div className="flex flex-1 flex-col justify-center gap-7 px-6 py-10 md:px-12 lg:px-[88px]">
        <Logo />
        <div className="animate-sube">
          <h1 className="font-display text-5xl leading-none md:text-[72px]">Entrá a tu kiosco</h1>
          <p className="mt-3.5 max-w-[420px] text-[17px] leading-normal text-tenue">
            Con tu cuenta de Google. Si todavía no tenés local, lo pedís adentro. Después la tablet sigue andando aunque se corte internet.
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <BotonGoogle clientId={clientId} alEntrar={alEntrar} />
          {error && <p className="text-sm text-error">{error}</p>}
        </div>
        <div className="flex max-w-[420px] flex-col items-start gap-2">
          {alUsarClave && (
            <button onClick={alUsarClave} className="text-[15px] font-semibold text-acento hover:text-tinta">
              Entrar con la clave del kiosco →
            </button>
          )}
          <p className="text-sm text-tenue">Los empleados no entran acá: usan el dispositivo que el dueño ya dejó vinculado al local.</p>
        </div>
        <p className="flex gap-4 pt-4 text-[13px] text-apagado">
          <Link to="/privacidad" className="underline underline-offset-4 hover:text-tinta">
            Privacidad
          </Link>
          <Link to="/terminos" className="underline underline-offset-4 hover:text-tinta">
            Términos
          </Link>
        </p>
      </div>
    </div>
  )
}

function Costado({ children }: { children: ReactNode }) {
  return (
    <div aria-hidden="true" className="hidden w-[560px] shrink-0 items-center justify-center overflow-hidden bg-lateral p-12 lg:flex">
      {children}
    </div>
  )
}

// El ticket como sale impreso: arriba el nombre del local y, si hay, la dirección.
function TicketDeMuestra({ titulo, direccion }: { titulo: string | null; direccion?: string | null }) {
  return (
    <div className="papel w-[340px] -rotate-2 animate-sube px-7 pt-6 pb-16 font-mono text-[15px]">
      <p className={`text-center font-semibold tracking-[0.12em] break-words uppercase ${titulo ? '' : 'text-tenue'}`}>{titulo || 'Tu kiosco'}</p>
      {direccion && <p className="mt-0.5 text-center text-[13px] break-words">{direccion}</p>}
      <div className="my-3 border-t-2 border-dashed border-papel-tenue/40" />
      <ul className="flex flex-col gap-2">
        {MUESTRA.map(([nombre, precio], indice) => (
          <li key={nombre} style={{ animationDelay: `${150 + indice * 70}ms` }} className="flex animate-entra items-baseline gap-2">
            <span>1 {nombre}</span>
            <span className="puntos" />
            <span>{precio}</span>
          </li>
        ))}
      </ul>
      <div className="my-3 border-t-2 border-dashed border-papel-tenue/40" />
      <p className="flex items-baseline justify-between">
        <span className="font-semibold tracking-[0.1em]">TOTAL</span>
        <span className="font-display text-[44px] leading-none">$ 9.900</span>
      </p>
    </div>
  )
}

function Logo() {
  return (
    <span className="flex items-center gap-3 font-display text-[30px] italic">
      <img src="/logo.svg" alt="" className="size-10" />
      Kioskardo
    </span>
  )
}

function ConCuenta({ cuenta, alSalir, children }: { cuenta: Cuenta; alSalir: () => void; children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-col">
      <header className="flex items-center justify-between gap-4 px-4 py-4 md:px-8 md:py-6">
        <Logo />
        <div className="flex min-w-0 items-center gap-4 text-sm">
          <span className="hidden truncate text-tenue sm:block">
            {cuenta.usuario.nombre} · {cuenta.usuario.email}
          </span>
          <button onClick={alSalir} className={accionChica}>
            Salir
          </button>
        </div>
      </header>
      <main className="flex flex-1">{children}</main>
    </div>
  )
}

// En PC, el ticket a la izquierda y el formulario a la derecha; en el celu, solo el formulario.
function ConTicket({ titulo, direccion, children }: { titulo: string | null; direccion?: string | null; children: ReactNode }) {
  return (
    <>
      <Costado>
        <TicketDeMuestra titulo={titulo} direccion={direccion} />
      </Costado>
      <div className="flex min-w-0 flex-1 flex-col px-4 py-8 md:px-12 md:py-12 lg:justify-center lg:px-[88px]">
        <div className="w-full max-w-xl">{children}</div>
      </div>
    </>
  )
}

// Sin locales: pide uno. El admin lo da de alta, salvo con ALTA_AUTOMATICA, que vuelve abierto.
function PedirLocal({ credencial, cuenta, alResponder, alVencer }: Sesion & { alResponder: (cuenta: Cuenta) => void; alVencer: () => void }) {
  const [nombre, setNombre] = useState(cuenta.solicitud?.nombre ?? '')
  const [direccion, setDireccion] = useState(cuenta.solicitud?.direccion ?? '')
  const [editando, setEditando] = useState(!cuenta.solicitud)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const enviar = async (pedido: () => Promise<Cuenta>) => {
    setEnviando(true)
    setError(null)
    try {
      alResponder(await pedido())
      setEditando(false)
    } catch (e) {
      if (e instanceof ErrorApi && e.status === 401) return alVencer()
      setError(e instanceof ErrorApi && e.status === 409 ? extraerMensaje(e) : 'No hay conexión con el servidor.')
    } finally {
      setEnviando(false)
    }
  }

  const pedir = (evento: FormEvent) => {
    evento.preventDefault()
    if (nombre.trim()) enviar(() => pedirLocal(credencial, nombre.trim(), direccion.trim() || null))
  }

  if (cuenta.solicitud && !editando) {
    return (
      <ConTicket titulo={cuenta.solicitud.nombre} direccion={cuenta.solicitud.direccion}>
        <div className="animate-sube space-y-8">
          <div>
            <h1 className="font-display text-[40px] leading-tight">Ya lo pediste</h1>
            <p className="mt-1 text-tenue">
              Cuando demos de alta <span className="font-semibold text-tinta">{cuenta.solicitud.nombre}</span>, aparece acá al entrar con{' '}
              <span className="font-semibold text-tinta-suave">{cuenta.usuario.email}</span>.
            </p>
          </div>
          <div className="space-y-3">
            {error && <p className="text-sm text-error">{error}</p>}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <button type="button" onClick={() => enviar(() => entrarConGoogle(credencial))} disabled={enviando} className={`${botonPrimario} px-5 py-3`}>
                {enviando ? 'Fijándome…' : 'Fijarme si ya está'}
              </button>
              <button type="button" onClick={() => setEditando(true)} className={accionChica}>
                Cambiar los datos
              </button>
            </div>
          </div>
          <AlPanel admin={cuenta.admin} />
        </div>
      </ConTicket>
    )
  }

  return (
    <ConTicket titulo={nombre.trim()} direccion={direccion.trim()}>
      <form onSubmit={pedir} className="space-y-8">
        <div>
          <h1 className="font-display text-[40px] leading-tight">Pedí tu local</h1>
          <p className="mt-1 text-tenue">
            Si ya te invitaron a uno, fijate que sea con este email: <span className="font-semibold text-tinta-suave">{cuenta.usuario.email}</span>.
          </p>
        </div>

        <div className="space-y-5">
          <Campo etiqueta="Nombre del local" ayuda="Sale arriba del ticket. Se cambia después en Admin.">
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Kiosco de la esquina" maxLength={120} autoFocus className={claseInput()} />
          </Campo>
          <Campo etiqueta="Dirección (opcional)">
            <input value={direccion} onChange={(e) => setDireccion(e.target.value)} maxLength={200} className={claseInput()} />
          </Campo>
        </div>

        <div className="space-y-3">
          {error && <p className="text-sm text-error">{error}</p>}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <button type="submit" disabled={!nombre.trim() || enviando} className={`${botonPrimario} w-full px-5 py-3 sm:w-auto`}>
              {enviando ? 'Pidiendo…' : 'Pedir acceso'}
            </button>
            {cuenta.solicitud && (
              <button type="button" onClick={() => setEditando(false)} className={accionChica}>
                Dejarlo como estaba
              </button>
            )}
          </div>
          <p className="text-sm text-tenue">
            Al pedirlo aceptás los{' '}
            <Link to="/terminos" className="underline underline-offset-4 hover:text-tinta">
              términos
            </Link>{' '}
            y la{' '}
            <Link to="/privacidad" className="underline underline-offset-4 hover:text-tinta">
              política de privacidad
            </Link>
            .
          </p>
        </div>

        <AlPanel admin={cuenta.admin} />
      </form>
    </ConTicket>
  )
}

function AlPanel({ admin }: { admin: boolean }) {
  if (!admin) return null
  return (
    <Link to="/sistema" className={`${accionChica} text-acento!`}>
      Ir al panel del sistema →
    </Link>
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
    <ConTicket titulo={local?.nombre ?? null} direccion={local?.direccion}>
      <form onSubmit={vincular} className="space-y-8">
        <div className="space-y-4">
          <div>
            <h1 className="font-display text-[40px] leading-tight">¿Qué local es este dispositivo?</h1>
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
    </ConTicket>
  )
}
