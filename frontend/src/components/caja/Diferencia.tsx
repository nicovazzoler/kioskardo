import { formatearPesosCorto } from '../../lib/dinero'

// Contado menos esperado: 0 cuadra, positivo sobra plata, negativo falta.
export function Diferencia({ monto, grande = false, enPapel = false }: { monto: number; grande?: boolean; enPapel?: boolean }) {
  const [texto, color] =
    monto === 0
      ? ['Justo', enPapel ? 'text-papel-verde' : 'text-ok']
      : monto > 0
        ? [`Sobran ${formatearPesosCorto(monto)}`, enPapel ? 'text-papel-tinta' : 'text-manteca']
        : [`Faltan ${formatearPesosCorto(-monto)}`, enPapel ? 'text-papel-rojo' : 'text-error']
  return <span className={`font-mono font-semibold whitespace-nowrap uppercase ${color} ${grande ? 'text-lg' : 'text-[13px]'}`}>{texto}</span>
}
