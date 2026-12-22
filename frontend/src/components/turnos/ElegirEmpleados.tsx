import type { Empleado } from '../../lib/modelos'
import { Avatar } from '../Avatar'
import { IconoTilde } from '../Iconos'
import { escalon } from '../../lib/estilos'

interface Props {
  empleados: Empleado[]
  elegidos: string[]
  alCambiar: (elegidos: string[]) => void
  // Para columnas angostas: sin la línea de abajo, que no entra en dos columnas.
  compacto?: boolean
}

export function ElegirEmpleados({ empleados, elegidos, alCambiar, compacto = false }: Props) {
  const alternar = (id: string) => alCambiar(elegidos.includes(id) ? elegidos.filter((e) => e !== id) : [...elegidos, id])

  return (
    <ul className={`grid gap-x-6 ${compacto ? 'grid-cols-2' : 'sm:grid-cols-2'}`}>
      {empleados.map((empleado, indice) => {
        const elegido = elegidos.includes(empleado.id)
        return (
          <li key={empleado.id} className="animate-sube" style={escalon(indice)}>
            <button
              type="button"
              onClick={() => alternar(empleado.id)}
              aria-pressed={elegido}
              className={`-mx-2 flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition hover:bg-elevado ${elegido ? 'text-acento' : ''}`}
            >
              <Avatar id={empleado.id} nombre={empleado.nombre} tamano={compacto ? 32 : 38} />
              <span className="min-w-0 flex-1">
                <span className={`block truncate ${elegido ? 'font-display text-[21px] leading-tight italic' : 'font-semibold'}`}>{empleado.nombre}</span>
                {!compacto && <span className="block text-xs text-tenue">{elegido ? 'Trabaja en este turno' : 'Tocá para sumarlo'}</span>}
              </span>
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition ${elegido ? '-rotate-12 animate-sella bg-sello text-sello-tinta' : 'border-2 border-dashed border-linea text-transparent'}`}
              >
                <IconoTilde tamano={16} />
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
