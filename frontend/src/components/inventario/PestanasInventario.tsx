import { NavLink } from 'react-router'

const PESTANAS = [
  { ruta: '/inventario', nombre: 'Productos' },
  { ruta: '/inventario/promos', nombre: 'Promos' },
]

export function PestanasInventario() {
  return (
    <nav aria-label="Secciones de inventario" className="flex shrink-0 gap-1 rounded-full bg-tarjeta p-1">
      {PESTANAS.map((p) => (
        <NavLink
          key={p.ruta}
          to={p.ruta}
          end
          className={({ isActive }) =>
            `flex h-8 items-center rounded-full px-3.5 text-sm font-semibold transition ${isActive ? 'bg-elevado text-tinta' : 'text-tenue hover:text-tinta'}`
          }
        >
          {p.nombre}
        </NavLink>
      ))}
    </nav>
  )
}
