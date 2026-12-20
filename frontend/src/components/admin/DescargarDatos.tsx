import { useState } from 'react'
import { descargarDatos } from '../../lib/exportar'

const HOJAS = [
  'Productos, con su stock',
  'Ventas, con cuánto se pagó con cada medio',
  'Lo que se vendió en cada venta',
  'Turnos, con el arqueo de caja',
  'Horas de los empleados',
  'Movimientos de caja',
]

const COLORES = ['bg-salvia', 'bg-rosa', 'bg-manteca', 'bg-lavanda', 'bg-celeste', 'bg-damasco']

export function DescargarDatos() {
  const [estado, setEstado] = useState<'listo' | 'armando' | 'error'>('listo')

  const descargar = async () => {
    setEstado('armando')
    try {
      await descargarDatos()
      setEstado('listo')
    } catch {
      setEstado('error')
    }
  }

  return (
    <section className="flex flex-col gap-3.5">
      <div>
        <h2 className="font-display text-[28px] leading-tight">Tus datos</h2>
        <p className="text-sm text-tenue">Todo lo cargado en el local, en un Excel que se abre con Excel o Google Sheets. Son tuyos.</p>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {HOJAS.map((hoja, indice) => (
          <li key={hoja} className="flex items-center gap-2.5 rounded-xl bg-tarjeta px-3.5 py-3 text-sm text-tinta-suave">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${COLORES[indice % COLORES.length]}`} />
            {hoja}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={() => void descargar()} disabled={estado === 'armando'} className="h-11 rounded-full bg-elevado px-5 text-sm font-bold hover:bg-borde disabled:opacity-60">
          {estado === 'armando' ? 'Armando el Excel…' : 'Descargar Excel'}
        </button>
        <span className="text-xs text-apagado">Se arma en el servidor: lo vendido sin conexión aparece cuando se sube.</span>
      </div>
      {estado === 'error' && <p className="text-sm text-error">No se pudo descargar. Revisá la conexión y probá de nuevo.</p>}
    </section>
  )
}
