import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { ErrorApi } from '../../lib/api'
import { entrarConGoogle, vincularDispositivo, type Cuenta } from '../../lib/cuenta'
import { datosCategoria } from '../../lib/categorias'
import { rutaDelUso, type Uso } from '../../lib/dispositivo'
import type { Categoria } from '../../lib/modelos'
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

// Decorado del costado: muestra cómo se ve la venta. Los índices de MUESTRA_LLENAS van pintados enteros.
const MUESTRA: [string, Categoria, string][] = [
  ['Gaseosa cola', 'bebidas', '$ 1.800'],
  ['Alfajor triple', 'golosinas', '$ 1.300'],
  ['Yerba 500 g', 'almacen', '$ 3.400'],
  ['Box 20', 'cigarrillos', '$ 3.900'],
  ['Agua 500 ml', 'bebidas', '$ 1.100'],
  ['Carga SUBE', 'otros', 'Precio libre'],
  ['Chicles menta', 'golosinas', '$ 700'],
  ['Leche 1 l', 'lacteos', '$ 1.200'],
  ['Pan lactal', 'almacen', '$ 2.600'],
  ['Energizante', 'bebidas', '$ 2.400'],
  ['Chocolate', 'golosinas', '$ 2.900'],
  ['Jamón cocido', 'fiambreria', '$ 1.900'],
  ['Galletitas', 'snacks', '$ 1.500'],
  ['Yogur bebible', 'lacteos', '$ 900'],
  ['Jugo 1 l', 'bebidas', '$ 1.600'],
]
const MUESTRA_LLENAS = [0, 4, 6, 10, 13]

function PantallaEntrar({ clientId, alEntrar, error, alUsarClave }: { clientId: string; alEntrar: (credencial: string) => void; error: string | null; alUsarClave?: () => void }) {
  return (
    <div className="flex min-h-full">
      <div aria-hidden="true" className="hidden w-[620px] shrink-0 grid-cols-3 content-center gap-3 overflow-hidden bg-lateral p-10 lg:grid">
        {MUESTRA.map(([nombre, valor, precio], indice) => {
          const cat = datosCategoria(valor)
          const llena = MUESTRA_LLENAS.includes(indice)
          return (
            <div
              key={nombre}
              style={{ animationDelay: `${indice * 45}ms` }}
              className={`flex h-[118px] animate-sube flex-col justify-between rounded-[14px] px-3.5 py-3 ${llena ? `${cat?.color} text-fondo` : `${cat?.suave} ${cat?.texto}`}`}
            >
              <span className="text-xs font-semibold opacity-70">{cat?.nombre}</span>
              <span className="leading-tight font-bold">{nombre}</span>
              <span className="text-sm opacity-75">{precio}</span>
            </div>
          )
        })}
      </div>

      <div className="flex flex-1 flex-col justify-center gap-7 px-6 py-10 md:px-12 lg:px-[88px]">
        <Logo />
        <div className="animate-sube">
          <h1 className="text-[40px] leading-[1.02] font-extrabold tracking-tight md:text-[52px]">Entrá a tu kiosco</h1>
          <p className="mt-3.5 max-w-[420px] text-[17px] leading-normal text-tenue">
            Con la cuenta de Google con la que te dieron de alta. Después la tablet sigue andando aunque se corte internet.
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

function Logo() {
  return (
    <span className="flex items-center gap-3 text-[22px] font-extrabold tracking-tight">
      <img src="/logo.svg" alt="" className="size-11" />
      Kioskardo
    </span>
  )
}

function ConCuenta({ cuenta, alSalir, children }: { cuenta: Cuenta; alSalir: () => void; children: ReactNode }) {
  return (
    <div className="min-h-full">
      <header className="flex items-center justify-between gap-4 px-4 py-4 md:px-8 md:py-6">
        <Logo />
        <div className="flex min-w-0 items-center gap-4 text-sm">
          <span className="hidden truncate text-tenue sm:block">
            {cuenta.usuario.nombre} · {cuenta.usuario.email}
          </span>
          <button onClick={alSalir} className="h-9 rounded-full bg-tarjeta px-3.5 font-semibold text-tinta-suave hover:text-tinta">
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
      <h1 className="text-[32px] leading-tight font-extrabold tracking-tight">Tu cuenta no tiene locales</h1>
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
          <h1 className="text-[32px] leading-tight font-extrabold tracking-tight">¿Qué local es este dispositivo?</h1>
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
