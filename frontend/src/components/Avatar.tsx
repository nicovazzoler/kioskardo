import { colorDePersona, iniciales } from '../lib/personas'

interface Props {
  id: string
  nombre: string
  tamano?: number
  // Dentro de algo ya pintado con el color de la persona: si no, el círculo no se vería.
  sobreSuColor?: boolean
}

export function Avatar({ id, nombre, tamano = 36, sobreSuColor = false }: Props) {
  return (
    <span
      aria-hidden="true"
      style={{ width: tamano, height: tamano, fontSize: tamano * 0.36 }}
      className={`flex shrink-0 items-center justify-center rounded-full font-extrabold text-fondo ${sobreSuColor ? 'bg-black/12' : colorDePersona(id)}`}
    >
      {iniciales(nombre)}
    </span>
  )
}
