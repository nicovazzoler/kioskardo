import { NavLink, Outlet } from 'react-router'
import { AvisoDemo } from '../components/AvisoDemo'
import { EstadoConexion } from '../components/EstadoConexion'
import { IconoAjustes, IconoCaja, IconoCandado, IconoInventario, IconoPantalla, IconoPromo, IconoVenta } from '../components/Iconos'
import { Ingreso } from '../components/cuenta/Ingreso'
import { AtiendeCompacto, IndicadorTurno } from '../components/turnos/IndicadorTurno'
import { useNecesitaClave } from '../lib/sesion'

const GRUPOS = [
  {
    titulo: 'Mostrador',
    secciones: [
      { ruta: '/', nombre: 'Venta', Icono: IconoVenta },
      { ruta: '/caja', nombre: 'Caja', Icono: IconoCaja },
      { ruta: '/inventario', nombre: 'Inventario', Icono: IconoInventario },
      { ruta: '/promos', nombre: 'Promos', Icono: IconoPromo },
    ],
  },
  { titulo: 'Gestión', secciones: [{ ruta: '/admin', nombre: 'Admin', Icono: IconoCandado }] },
  { titulo: 'Otros', secciones: [{ ruta: '/ajustes', nombre: 'Ajustes', Icono: IconoAjustes }] },
]

const SECCIONES = GRUPOS.flatMap((g) => g.secciones)

const claseItem = (activo: boolean) =>
  `flex h-10 items-center gap-2.5 rounded-xl px-2.5 text-sm ${activo ? 'bg-elevado font-bold text-tinta' : 'font-medium text-tinta-suave hover:bg-tarjeta hover:text-tinta'}`

// Celular: barra de navegación abajo, al alcance del pulgar.
// Tablet/PC (md en adelante): barra lateral fija a la izquierda.
export function AppLayout() {
  const necesitaClave = useNecesitaClave()

  return (
    <div className="flex h-full flex-col md:flex-row">
      <nav aria-label="Secciones" className="hidden w-[216px] shrink-0 flex-col bg-lateral px-3.5 pt-5 pb-4 md:flex">
        <div className="flex items-center gap-2.5 px-1 pb-3">
          <img src="/logo.svg" alt="" className="h-[34px] w-[34px]" />
          <span className="text-[17px] font-extrabold tracking-tight">Kioskardo</span>
        </div>
        {GRUPOS.map((grupo) => (
          <div key={grupo.titulo} className="flex flex-col gap-0.5">
            <p className="px-2.5 pt-3.5 pb-1.5 text-[11px] font-semibold text-apagado">{grupo.titulo}</p>
            {grupo.secciones.map(({ ruta, nombre, Icono }) => (
              <NavLink key={ruta} to={ruta} end={ruta === '/'} className={({ isActive }) => claseItem(isActive)}>
                <Icono tamano={18} />
                {nombre}
              </NavLink>
            ))}
            {grupo.titulo === 'Otros' && (
              <a href="/pantalla" target="_blank" className={claseItem(false)}>
                <IconoPantalla tamano={18} />
                Pantalla del cliente
              </a>
            )}
          </div>
        ))}
        <div className="mt-auto flex flex-col gap-3 px-1">
          <EstadoConexion />
          <IndicadorTurno />
        </div>
      </nav>

      <nav aria-label="Secciones" className="order-last flex shrink-0 bg-lateral pb-[env(safe-area-inset-bottom)] md:hidden">
        {SECCIONES.map(({ ruta, nombre, Icono }) => (
          <NavLink
            key={ruta}
            to={ruta}
            end={ruta === '/'}
            className={({ isActive }) => `flex flex-1 flex-col items-center gap-1 py-2 text-xs ${isActive ? 'font-bold text-tinta' : 'text-tenue'}`}
          >
            {({ isActive }) => (
              <>
                <span className={`flex h-7 w-12 items-center justify-center rounded-full ${isActive ? 'bg-acento text-fondo' : ''}`}>
                  <Icono tamano={20} />
                </span>
                {nombre}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 px-4 py-3 md:hidden">
          <span className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
            <img src="/logo.svg" alt="" className="h-7 w-7" />
            Kioskardo
          </span>
          <span className="flex min-w-0 items-center gap-4">
            <AtiendeCompacto />
            <EstadoConexion />
          </span>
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
