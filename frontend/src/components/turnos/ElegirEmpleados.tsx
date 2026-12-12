import type { Empleado } from '../../lib/modelos'
import { colorDePersona } from '../../lib/personas'
import { Avatar } from '../Avatar'
import { IconoTilde } from '../Iconos'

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
    <ul className={`grid gap-2.5 ${compacto ? 'grid-cols-2' : 'sm:grid-cols-2'}`}>
      {empleados.map((empleado, indice) => {
        const elegido = elegidos.includes(empleado.id)
        return (
          <li key={empleado.id} className="animate-sube" style={{ animationDelay: `${indice * 50}ms` }}>
            <button
              type="button"
              onClick={() => alternar(empleado.id)}
              aria-pressed={elegido}
              className={`flex w-full items-center gap-3 rounded-[14px] p-3 text-left transition hover:-translate-y-0.5 ${
                elegido ? `${colorDePersona(empleado.id)} text-fondo` : 'bg-tarjeta'
              }`}
            >
              <Avatar id={empleado.id} nombre={empleado.nombre} tamano={compacto ? 34 : 42} sobreSuColor={elegido} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{empleado.nombre}</span>
                {!compacto && (
                  <span className={`block text-xs ${elegido ? 'text-black/65' : 'text-tenue'}`}>{elegido ? 'Trabaja en este turno' : 'Tocá para sumarlo'}</span>
                )}
              </span>
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${elegido ? 'bg-fondo text-tinta' : 'border border-borde text-transparent'}`}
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
