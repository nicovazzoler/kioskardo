import { useState } from 'react'
import { CODIGO_DEMO } from '../../lib/demo'
import { pinCorrecto } from '../../lib/empleados'
import { useKiosko } from '../../lib/kiosko'
import type { Empleado } from '../../lib/modelos'
import { TecladoCodigo } from '../admin/TecladoCodigo'
import { Avatar } from '../Avatar'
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
    <Modal titulo={titulo} alCerrar={alCerrar}>
      <p className="-mt-2 mb-5 text-sm text-tenue">{detalle}</p>
      <div className="flex flex-col gap-5 pb-1">
        <ul className="grid grid-cols-2 gap-x-6">
          {candidatos.map((empleado) => {
            const marcado = elegido?.id === empleado.id
            return (
              <li key={empleado.id}>
                <button
                  type="button"
                  onClick={() => elegir(empleado)}
                  aria-pressed={marcado}
                  className={`-mx-2 flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition hover:bg-elevado ${marcado ? 'text-acento' : ''}`}
                >
                  <Avatar id={empleado.id} nombre={empleado.nombre} tamano={40} />
                  <span className="min-w-0">
                    <span className={`block truncate ${marcado ? 'font-display text-[22px] leading-tight italic' : 'text-[17px]'}`}>{empleado.nombre}</span>
                    <span className="block text-xs text-tenue">
                      {empleado.id === actual ? 'Atiende ahora' : empleado.pin_hash ? 'Con PIN' : 'Sin PIN'}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
        {elegido && (
          <div className="flex animate-sube flex-col items-center gap-2">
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
