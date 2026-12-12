import { formatearPesosCorto } from '../../lib/dinero'

// Contado menos esperado: 0 cuadra, positivo sobra plata, negativo falta.
export function Diferencia({ monto, grande = false }: { monto: number; grande?: boolean }) {
  const [texto, color] =
    monto === 0
      ? ['Justo', 'bg-acento text-fondo']
      : monto > 0
        ? [`Sobran ${formatearPesosCorto(monto)}`, 'bg-manteca text-fondo']
        : [`Faltan ${formatearPesosCorto(-monto)}`, 'bg-error text-fondo']
  return (
    <span className={`inline-flex items-center rounded-full font-bold whitespace-nowrap ${color} ${grande ? 'px-4 py-1.5 text-lg' : 'px-2.5 py-0.5 text-xs'}`}>
      {texto}
    </span>
  )
}
