import { USOS, type Uso } from '../../lib/dispositivo'
import { IconoTilde } from '../Iconos'
import { ESTILO_USO } from './estiloUso'
import { escalon } from '../../lib/estilos'

interface Props {
  titulo: string
  detalle: string
  elegida: boolean
  alElegir: () => void
}

export function FilaOpcion({ titulo, detalle, elegida, alElegir }: Props) {
  return (
    <button
      type="button"
      aria-pressed={elegida}
      onClick={alElegir}
      className={`flex w-full items-center gap-3 rounded-[14px] px-4 py-3.5 text-left transition ${elegida ? 'bg-papel text-papel-tinta' : 'hover:bg-elevado'}`}
    >
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{titulo}</span>
        <span className={`block text-sm ${elegida ? 'text-papel-tenue' : 'text-tenue'}`}>{detalle}</span>
      </span>
      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${elegida ? 'bg-sello text-sello-tinta' : 'border border-borde text-transparent'}`}>
        <IconoTilde tamano={16} />
      </span>
    </button>
  )
}

export function ElegirUso({ valor, alCambiar }: { valor: Uso; alCambiar: (uso: Uso) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
      {USOS.map(({ uso, nombre, descripcion }, indice) => {
        const elegido = valor === uso
        const estilo = ESTILO_USO[uso]
        return (
          <button
            key={uso}
            type="button"
            aria-pressed={elegido}
            onClick={() => alCambiar(uso)}
            style={escalon(indice)}
            className={`flex min-h-[140px] animate-sube flex-col items-start justify-between gap-3 rounded-[14px] p-3.5 text-left transition ${
              elegido ? 'bg-papel text-papel-tinta' : 'text-tinta hover:bg-elevado'
            }`}
          >
            <span className={`flex h-10 w-10 items-center justify-center rounded-full text-lateral ${estilo.color}`}>{estilo.icono}</span>
            <span>
              <span className={`block ${elegido ? 'font-display text-[22px] leading-tight' : 'font-bold'}`}>{nombre}</span>
              <span className={`block text-xs leading-snug ${elegido ? 'text-papel-tenue' : 'text-tenue'}`}>{descripcion}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
