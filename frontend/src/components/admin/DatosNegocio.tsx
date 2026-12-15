import { useState, type FormEvent } from 'react'
import { leerColumnas } from '../../lib/impresora'
import { botonPrimario, claseInput } from '../../lib/estilos'
import { guardarKiosko } from '../../lib/kiosko'
import type { Kiosko, KioskoGuardar } from '../../lib/modelos'
import { armarTicket } from '../../lib/ticket'
import { VENTA_DE_EJEMPLO } from '../../lib/ventaDeEjemplo'
import { Campo } from '../Campos'
import { VistaTicket } from '../ticket/VistaTicket'
import { DescargarDatos } from './DescargarDatos'

export function DatosNegocio({ kiosko }: { kiosko: Kiosko }) {
  const [campos, setCampos] = useState({
    nombre: kiosko.nombre,
    direccion: kiosko.direccion ?? '',
    telefono: kiosko.telefono ?? '',
    pie: kiosko.pie_ticket ?? '',
  })
  const [columnas] = useState(leerColumnas)
  const [estado, setEstado] = useState<'editando' | 'guardado' | 'falta-nombre'>('editando')

  const cambiar = (campo: keyof typeof campos, valor: string) => {
    setCampos((actuales) => ({ ...actuales, [campo]: valor }))
    setEstado('editando')
  }

  const datos: KioskoGuardar = {
    nombre: campos.nombre.trim(),
    direccion: campos.direccion.trim() || null,
    telefono: campos.telefono.trim() || null,
    pie_ticket: campos.pie.trim() || null,
  }
  const lineas = armarTicket(VENTA_DE_EJEMPLO, { ...datos, nombre: datos.nombre || 'Nombre del negocio' }, columnas)

  const guardar = async (evento: FormEvent) => {
    evento.preventDefault()
    if (!datos.nombre) return setEstado('falta-nombre')
    await guardarKiosko(kiosko.id, datos)
    setEstado('guardado')
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      <div className="flex flex-col gap-8">
        <form onSubmit={guardar} className="flex flex-col gap-4" noValidate>
          <div>
            <h1 className="text-[26px] font-extrabold tracking-tight">Datos del negocio</h1>
            <p className="text-sm text-tenue">Salen arriba y abajo de cada ticket.</p>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Campo etiqueta="Nombre del negocio" error={estado === 'falta-nombre' ? 'Falta el nombre' : null}>
              <input value={campos.nombre} onChange={(e) => cambiar('nombre', e.target.value)} className={claseInput(estado === 'falta-nombre')} />
            </Campo>
            <Campo etiqueta="Teléfono (opcional)">
              <input value={campos.telefono} onChange={(e) => cambiar('telefono', e.target.value)} inputMode="tel" className={claseInput()} />
            </Campo>
            <Campo etiqueta="Dirección (opcional)">
              <input value={campos.direccion} onChange={(e) => cambiar('direccion', e.target.value)} placeholder="Ej: Av. Siempreviva 742" className={claseInput()} />
            </Campo>
            <Campo etiqueta="Mensaje al pie (opcional)">
              <input value={campos.pie} onChange={(e) => cambiar('pie', e.target.value)} placeholder="¡Gracias por su compra!" className={claseInput()} />
            </Campo>
          </div>
          <div className="flex items-center gap-3">
            <button type="submit" className={`${botonPrimario} h-11 px-6 text-sm`}>
              Guardar
            </button>
            {estado === 'guardado' && <span className="animate-pop text-sm font-semibold text-ok">Guardado</span>}
          </div>
        </form>
        <DescargarDatos />
      </div>

      <aside className="flex flex-col gap-4 rounded-[24px] bg-panel p-6">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight">Así sale el ticket</h2>
          <p className="text-sm text-tenue">Venta de ejemplo, se actualiza mientras escribís</p>
        </div>
        <div className="overflow-x-auto rounded-xl bg-fondo py-5">
          <VistaTicket lineas={lineas} columnas={columnas} />
        </div>
      </aside>
    </div>
  )
}
