import { colorDePersona, iniciales } from '../lib/personas'

interface Props {
  id: string
  nombre: string
  tamano?: number
}

// text-lateral y no text-fondo: adentro de un papel, fondo pasa a ser el color del papel.
export function Avatar({ id, nombre, tamano = 36 }: Props) {
  return (
    <span
      aria-hidden="true"
      style={{ width: tamano, height: tamano, fontSize: tamano * 0.36 }}
      className={`flex shrink-0 items-center justify-center rounded-full font-bold text-lateral ${colorDePersona(id)}`}
    >
      {iniciales(nombre)}
    </span>
  )
}
