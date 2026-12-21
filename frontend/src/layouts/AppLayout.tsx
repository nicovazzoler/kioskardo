import { Link, NavLink, Outlet } from 'react-router'
import { AvisoDemo } from '../components/AvisoDemo'
import { EstadoConexion } from '../components/EstadoConexion'
import { Ingreso } from '../components/cuenta/Ingreso'
import { AtiendeCompacto, TurnoEnRiel } from '../components/turnos/IndicadorTurno'
import { useNecesitaClave } from '../lib/sesion'

const SECCIONES = [
  { ruta: '/', nombre: 'Venta' },
  { ruta: '/caja', nombre: 'Caja' },
  { ruta: '/inventario', nombre: 'Stock' },
  { ruta: '/promos', nombre: 'Promos' },
  { ruta: '/admin', nombre: 'Admin' },
  { ruta: '/ajustes', nombre: 'Ajustes' },
]

const claseSeccion = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-10 items-center justify-center text-[13px] font-semibold transition ${isActive ? 'text-acento' : 'text-tinta-suave hover:text-tinta'}`

// Celular: nombre y secciones arriba, en palabras. Tablet/PC (md en adelante): riel angosto a la izquierda.
export function AppLayout() {
  const necesitaClave = useNecesitaClave()

  return (
    <div className="flex h-full flex-col md:flex-row">
      <nav aria-label="Secciones" className="hidden w-[104px] shrink-0 flex-col items-center gap-6 overflow-y-auto pt-7 pb-5 md:flex">
        <Link to="/" className="font-display text-[34px] leading-none italic [writing-mode:vertical-rl] rotate-180">
          Kioskardo
        </Link>
        <div className="my-auto flex w-full flex-col">
          {SECCIONES.map(({ ruta, nombre }) => (
            <NavLink key={ruta} to={ruta} end={ruta === '/'} className={claseSeccion}>
              {nombre}
            </NavLink>
          ))}
          <a href="/pantalla" target="_blank" className="flex min-h-10 items-center justify-center text-[13px] font-semibold text-tenue hover:text-tinta">
            Pantalla ↗
          </a>
        </div>
        <div className="flex w-full flex-col items-center gap-3 px-2 text-center">
          <TurnoEnRiel />
          <EstadoConexion />
        </div>
      </nav>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="shrink-0 px-4 pt-3 md:hidden">
          <div className="flex items-baseline justify-between gap-3">
            <Link to="/" className="font-display text-[28px] leading-none italic">
              Kioskardo
            </Link>
            <span className="flex min-w-0 items-center gap-4">
              <AtiendeCompacto />
              <EstadoConexion />
            </span>
          </div>
          <nav aria-label="Secciones" className="-mx-4 flex gap-5 overflow-x-auto px-4 [scrollbar-width:none]">
            {SECCIONES.map(({ ruta, nombre }) => (
              <NavLink key={ruta} to={ruta} end={ruta === '/'} className={claseSeccion}>
                {nombre}
              </NavLink>
            ))}
          </nav>
        </header>
        <AvisoDemo />
        {/* Sin padding: cada página decide el suyo (la venta usa todo el alto y ancho). */}
        <main className="min-h-0 flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
      {necesitaClave && <Ingreso />}
    </div>
  )
}
