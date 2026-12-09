import { useState } from 'react'
import { botonPrimario } from '../../lib/estilos'
import { descargarDatos } from '../../lib/exportar'

const HOJAS = [
  'Productos, con su stock',
  'Ventas, con cuánto se pagó con cada medio',
  'Lo que se vendió en cada venta',
  'Turnos, con el arqueo de caja',
  'Horas de los empleados',
  'Movimientos de caja',
]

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
    <div className="max-w-xl space-y-5">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">Tus datos</h1>
        <p className="mt-1 text-sm text-tenue">Todo lo que se cargó en el local, en un Excel que se abre con Excel o Google Sheets. Son tuyos.</p>
      </div>
      <ul className="space-y-1.5 border-y border-linea py-4 text-sm text-tinta-suave">
        {HOJAS.map((hoja) => (
          <li key={hoja}>{hoja}</li>
        ))}
      </ul>
      <button onClick={() => void descargar()} disabled={estado === 'armando'} className={`${botonPrimario} px-6 py-3`}>
        {estado === 'armando' ? 'Armando el Excel…' : 'Descargar Excel'}
      </button>
      {estado === 'error' && <p className="text-sm text-error">No se pudo descargar. Revisá la conexión y probá de nuevo.</p>}
      <p className="text-sm text-tenue">Se arma en el servidor: lo vendido sin conexión aparece cuando se sube.</p>
    </div>
  )
}
