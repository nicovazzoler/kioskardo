import { useState } from 'react'
import { CODIGO_DEMO } from '../../lib/demo'
import { pinCorrecto } from '../../lib/empleados'
import { useKiosko } from '../../lib/kiosko'
import type { Empleado } from '../../lib/modelos'
import { TecladoCodigo } from '../admin/TecladoCodigo'
import { Modal } from '../Modal'

interface Props {
  candidatos: Empleado[]
  actual?: string | null
  titulo?: string
  detalle?: string
  alElegir: (empleadoId: string) => void
  alCerrar: () => void
}

// Elegir a alguien sin PIN no pide nada; con PIN, el teclado aparece al lado de la lista.
export function ElegirQuienAtiende({ candidatos, actual = null, titulo = '¿Quién atiende?', detalle = 'Las ventas que siguen quedan a su nombre.', alElegir, alCerrar }: Props) {
  const kiosko = useKiosko()
  const [elegido, setElegido] = useState<Empleado | null>(() => (candidatos.length === 1 && candidatos[0].pin_hash ? candidatos[0] : null))

  const elegir = (empleado: Empleado) => {
    if (empleado.pin_hash) setElegido(empleado)
    else alElegir(empleado.id)
  }

  return (
    <Modal titulo={titulo} alCerrar={alCerrar} ancho>
      <p className="-mt-2 mb-5 text-sm text-tenue">{detalle}</p>
      <div className="flex flex-col gap-6 pb-2 md:flex-row">
        <ul className="flex flex-col gap-2 md:w-52 md:shrink-0">
          {candidatos.map((empleado) => (
            <li key={empleado.id}>
              <button
                type="button"
                onClick={() => elegir(empleado)}
                aria-pressed={elegido?.id === empleado.id}
                className={`flex w-full flex-col items-start rounded-lg border px-4 py-3 text-left ${
                  elegido?.id === empleado.id ? 'border-acento bg-elevado font-bold' : 'border-borde hover:border-tenue'
                }`}
              >
                <span>{empleado.nombre}</span>
                <span className="text-xs font-normal text-tenue">{empleado.id === actual ? 'Atiende ahora' : empleado.pin_hash ? 'Con PIN' : 'Sin PIN'}</span>
              </button>
            </li>
          ))}
        </ul>
        {elegido && (
          <div className="flex flex-1 flex-col items-center gap-2">
            <p className="text-sm text-tinta-suave">
              PIN de {elegido.nombre}
              {kiosko?.demo && <span className="text-tenue"> (en la demo: {CODIGO_DEMO})</span>}
            </p>
            <TecladoCodigo
              key={elegido.id}
              mensajeError="PIN incorrecto"
              alCompletar={async (pin) => {
                if (!(await pinCorrecto(elegido, pin))) return false
                alElegir(elegido.id)
                return true
              }}
            />
          </div>
        )}
      </div>
    </Modal>
  )
}
