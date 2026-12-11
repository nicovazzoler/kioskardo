import { USOS, type Uso } from '../../lib/dispositivo'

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
      className={`flex w-full items-start gap-3 rounded-md px-3 py-3 text-left ring-1 ring-inset ${elegida ? 'bg-elevado ring-acento' : 'ring-linea hover:bg-elevado'}`}
    >
      <span
        className={`mt-1 size-4 shrink-0 rounded-full border-2 ${elegida ? 'border-acento bg-acento shadow-[inset_0_0_0_3px_var(--color-elevado)]' : 'border-apagado'}`}
      />
      <span>
        <span className="block font-semibold">{titulo}</span>
        <span className="block text-sm text-tenue">{detalle}</span>
      </span>
    </button>
  )
}

export function ElegirUso({ valor, alCambiar }: { valor: Uso; alCambiar: (uso: Uso) => void }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {USOS.map(({ uso, nombre, descripcion }) => (
        <FilaOpcion key={uso} titulo={nombre} detalle={descripcion} elegida={valor === uso} alElegir={() => alCambiar(uso)} />
      ))}
    </div>
  )
}
