import { leerConfig } from './config'
import { esteDispositivo } from './dispositivo'
import { kioskoDelToken, leerToken } from './sesion'

type Sentry = typeof import('./sentry')

const CLAVE = 'kioskardo:sentry'
const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g
const MAXIMO_PENDIENTES = 10

let sentry: Sentry | null = null
// Los errores de antes de que cargue Sentry. null si el servidor no tiene SENTRY_DSN.
let pendientes: unknown[] | null = []

// Sentry se baja solo si el servidor tiene SENTRY_DSN. El DSN queda guardado para que un error
// al abrir la app sin conexión también se registre.
export function iniciarReporteDeErrores() {
  addEventListener('error', alFallar)
  addEventListener('unhandledrejection', alRechazar)
  const guardado = leerGuardado()
  if (guardado) void cargar(guardado)
  leerConfig().then(
    ({ sentry_dsn }) => {
      guardar(sentry_dsn)
      if (!sentry_dsn && !sentry) {
        dejarDeEscuchar()
        pendientes = null
      } else if (sentry_dsn && !guardado) void cargar(sentry_dsn)
    },
    () => {},
  )
}

export function reportarError(error: unknown) {
  if (sentry) sentry.captureException(error)
  else if (pendientes && pendientes.length < MAXIMO_PENDIENTES) pendientes.push(error)
}

async function cargar(dsn: string) {
  const s = await import('./sentry')
  s.init({
    dsn,
    // Lo que no se pudo mandar queda en el dispositivo y sale cuando vuelve la conexión.
    transport: s.makeBrowserOfflineTransport(s.makeFetchTransport),
    // BrowserSession avisa cada vez que se abre la app: solo queremos los errores.
    integrations: (integraciones) => integraciones.filter((i) => i.name !== 'BrowserSession'),
    beforeSend: (evento) => {
      evento.tags = { ...evento.tags, ...etiquetas() }
      return JSON.parse(JSON.stringify(evento).replace(EMAIL, '[email]'))
    },
  })
  dejarDeEscuchar()
  sentry = s
  pendientes?.forEach((error) => s.captureException(error))
  pendientes = []
}

// Para saber de qué local y de qué dispositivo es cada error.
function etiquetas(): Record<string, string> {
  const dispositivo = esteDispositivo()
  if (dispositivo) return { dispositivo: dispositivo.id, uso: dispositivo.uso }
  const token = leerToken()
  const kiosko = token ? kioskoDelToken(token) : null
  return kiosko ? { kiosko } : {}
}

function alFallar(evento: ErrorEvent) {
  reportarError(evento.error ?? evento.message)
}

function alRechazar(evento: PromiseRejectionEvent) {
  reportarError(evento.reason)
}

function dejarDeEscuchar() {
  removeEventListener('error', alFallar)
  removeEventListener('unhandledrejection', alRechazar)
}

function leerGuardado(): string | null {
  try {
    return localStorage.getItem(CLAVE)
  } catch {
    return null
  }
}

function guardar(dsn: string | null) {
  try {
    if (dsn) localStorage.setItem(CLAVE, dsn)
    else localStorage.removeItem(CLAVE)
  } catch {
    // Sin almacenamiento, Sentry carga recién cuando responde el servidor.
  }
}
