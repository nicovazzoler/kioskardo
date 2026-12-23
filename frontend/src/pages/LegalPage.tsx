import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router'
import { useConfig, type ConfigServidor } from '../lib/config'

const ACTUALIZADO = '23 de diciembre de 2026'

export function PrivacidadPage() {
  const config = useConfig()
  return (
    <PaginaLegal titulo="Privacidad">
      <Seccion titulo="Qué guardamos">
        <p>De tu cuenta de Google, solo el nombre, el email y el identificador que Google le da a la cuenta. No vemos tu contraseña ni entramos a tu correo, tus archivos o tus contactos.</p>
        <p>De cada local, lo que se carga al usarlo:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Nombre, dirección, teléfono y pie del ticket.</li>
          <li>Productos, precios, costos y movimientos de stock.</li>
          <li>Ventas, con sus productos y medios de pago.</li>
          <li>Turnos, arqueos y movimientos de caja.</li>
          <li>Nombres de los empleados y sus horarios de entrada y salida.</li>
          <li>Emails de los encargados invitados.</li>
          <li>Dispositivos vinculados: nombre, para qué se usan y cuándo se usaron por última vez.</li>
        </ul>
        <p>No pedimos datos de los clientes del comercio ni de sus tarjetas.</p>
        {config?.demo && <p>En la demo pública todo lo que se carga se borra cada noche.</p>}
      </Seccion>

      <Seccion titulo="Para qué">
        <p>Solo para que el sistema funcione: entrar con tu cuenta, tener los mismos datos en todos los dispositivos del local y armar los resúmenes de caja. No los vendemos, no los compartimos con nadie y no los usamos para publicidad.</p>
      </Seccion>

      <Seccion titulo="Dónde quedan">
        <p>En un servidor contratado para alojar Kioskardo, al que solo accede quien lo administra.</p>
        <p>Cada dispositivo guarda además una copia de los datos de su local para poder vender sin internet, y la sesión con la que entra. No usamos cookies de seguimiento. El botón para entrar lo carga Google, con su propia política de privacidad.</p>
        <p>Cuando algo falla, un informe técnico del error va a Sentry, un servicio para encontrar y arreglar fallas: qué falló, en qué pantalla, en qué dispositivo y con qué navegador. No incluye tu email ni lo que se carga en los formularios.</p>
      </Seccion>

      <Seccion titulo="Llevártelos o borrarlos">
        <p>El dueño puede descargar todos los datos del local en Excel desde Admin → Tus datos.</p>
        <p>
          Para borrar el local o tu cuenta, <Contacto config={config} /> desde el email de la cuenta. Te avisamos por mail cuando esté hecho. Un local dado de baja deja de funcionar, pero sus datos se guardan hasta que pidas borrarlos.
        </p>
        <p>
          La Ley 25.326 te da derecho a pedir acceso, corrección o borrado de tus datos personales. La Agencia de Acceso a la Información Pública, como órgano de control de esa ley, atiende las denuncias y reclamos por su incumplimiento.
        </p>
      </Seccion>
    </PaginaLegal>
  )
}

export function TerminosPage() {
  const config = useConfig()
  return (
    <PaginaLegal titulo="Términos de uso">
      <Seccion titulo="Qué es">
        <p>Kioskardo es un sistema de punto de venta para kioscos y almacenes. El dueño entra con su cuenta de Google y pide su local; Kioskardo lo da de alta.</p>
      </Seccion>

      <Seccion titulo="Quién responde por cada local">
        <p>El dueño decide quién tiene acceso: los encargados que suma y los dispositivos que vincula. Si se pierde un dispositivo, desvinculalo desde Admin → Dispositivos.</p>
        <p>Los datos son del comercio: los puede descargar o pedir que se borren cuando quiera.</p>
      </Seccion>

      <Seccion titulo="Lo que no hace">
        <p>Los tickets no son comprobantes fiscales: Kioskardo no factura ni reemplaza la facturación ante ARCA.</p>
        <p>Las ventas hechas sin internet se suben cuando vuelve la conexión. Si antes se borran los datos del navegador, las que faltaban subir se pierden.</p>
        <p>Hacemos lo posible para que funcione sin cortes, pero no podemos garantizarlo.</p>
      </Seccion>

      <Seccion titulo="Baja">
        <p>Un local se puede dar de baja si se usa para algo distinto de vender o si se dejan de cumplir las condiciones acordadas con el comercio. Sus datos se guardan hasta que el dueño pida borrarlos.</p>
      </Seccion>

      <Seccion titulo="Cambios y consultas">
        <p>
          Si estos términos cambian, se publican acá con la fecha nueva. Para cualquier consulta, <Contacto config={config} />.
        </p>
      </Seccion>
    </PaginaLegal>
  )
}

// Sin CONTACTO_EMAIL en el servidor, deriva a quien dio el alta del local.
function Contacto({ config }: { config: ConfigServidor | null | undefined }) {
  if (!config?.contacto) return <>escribile a quien te dio el alta en Kioskardo</>
  return (
    <>
      escribí a{' '}
      <a href={`mailto:${config.contacto}`} className="font-semibold text-acento hover:text-tinta">
        {config.contacto}
      </a>
    </>
  )
}

const claseEnlace = 'font-display text-lg text-tinta-suave hover:text-tinta aria-[current=page]:onda'

function PaginaLegal({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="min-h-full">
      <header className="flex items-center justify-between gap-4 px-4 py-4 md:px-8">
        <Link to="/" className="flex items-center gap-2.5 font-display text-[26px] italic">
          <img src="/logo.svg" alt="" className="size-8" />
          Kioskardo
        </Link>
        <nav className="flex gap-4 text-sm">
          <NavLink to="/privacidad" className={claseEnlace}>
            Privacidad
          </NavLink>
          <NavLink to="/terminos" className={claseEnlace}>
            Términos
          </NavLink>
        </nav>
      </header>
      <main className="mx-auto max-w-2xl space-y-10 px-4 py-8 md:py-12">
        <div>
          <h1 className="font-display text-5xl leading-none md:text-[64px]">{titulo}</h1>
          <p className="mt-2 font-mono text-xs tracking-[0.08em] text-tenue uppercase">Actualizado el {ACTUALIZADO}</p>
        </div>
        {children}
      </main>
    </div>
  )
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="font-display text-[28px] leading-tight">{titulo}</h2>
      <div className="space-y-3 text-tinta-suave">{children}</div>
    </section>
  )
}
