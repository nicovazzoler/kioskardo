import type { EstadoVivo } from '../lib/vivo'

export function EstadoSala({ estado, cajas }: { estado: EstadoVivo; cajas: number }) {
  const [punto, texto] =
    estado === 'conectando'
      ? ['bg-manteca', 'Conectando…']
      : estado === 'sin-conexion'
        ? ['bg-error', 'Sin conexión']
        : cajas === 0
          ? ['bg-manteca', 'Esperando a la caja']
          : ['bg-acento', 'Conectado a la caja']

  return (
    <span className="flex shrink-0 items-center gap-1.5 text-xs text-tenue">
      <span className={`h-[7px] w-[7px] rounded-full ${punto}`} />
      {texto}
    </span>
  )
}
