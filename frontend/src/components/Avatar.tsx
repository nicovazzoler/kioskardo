import { colorDePersona, iniciales } from '../lib/personas'

export function Avatar({ id, nombre, tamano = 36 }: { id: string; nombre: string; tamano?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: tamano, height: tamano, fontSize: tamano * 0.36 }}
      className={`flex shrink-0 items-center justify-center rounded-full font-extrabold text-fondo ${colorDePersona(id)}`}
    >
      {iniciales(nombre)}
    </span>
  )
}
