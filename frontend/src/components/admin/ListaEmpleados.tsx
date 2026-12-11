import { useState, type FormEvent } from 'react'
import { useCajaAbierta } from '../../lib/cajas'
import { guardarEmpleado, ponerPin, useEmpleados } from '../../lib/empleados'
import { botonPrimario, claseInput } from '../../lib/estilos'
import type { Empleado } from '../../lib/modelos'
import { normalizar } from '../../lib/texto'
import { usePresencias } from '../../lib/turnos'
import { nuevoId } from '../../lib/uuid'

export function ListaEmpleados() {
  const empleados = useEmpleados()
  const caja = useCajaAbierta()
  const presencias = usePresencias(caja?.id)
  const [nombre, setNombre] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [conPinAbierto, setConPinAbierto] = useState<string | null>(null)
  const presentes = new Set((presencias ?? []).filter((p) => p.salida === null).map((p) => p.empleado_id))

  const agregar = async (evento: FormEvent) => {
    evento.preventDefault()
    const limpio = nombre.trim().replace(/\s+/g, ' ')
    if (!limpio) return
    if (empleados?.some((e) => normalizar(e.nombre) === normalizar(limpio))) return setError('Ya hay un empleado con ese nombre')
    await guardarEmpleado({ id: nuevoId(), nombre: limpio, activo: true, pin_hash: null })
    setNombre('')
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">Empleados</h1>
        <p className="mt-1 text-sm text-tenue">No tienen usuario: se los marca al abrir el turno y cada uno atiende con su PIN.</p>
      </div>

      <form onSubmit={agregar}>
        <div className="flex gap-2">
          <input
            value={nombre}
            onChange={(e) => {
              setNombre(e.target.value)
              setError(null)
            }}
            maxLength={80}
            aria-label="Nombre del empleado"
            placeholder="Nombre del empleado nuevo"
            className={claseInput(error !== null)}
          />
          <button type="submit" disabled={!nombre.trim()} className={`${botonPrimario} shrink-0 px-5`}>
            Agregar
          </button>
        </div>
        {error && <p className="mt-1 text-sm text-error">{error}</p>}
      </form>

      {empleados && empleados.length === 0 ? (
        <p className="text-tenue">Todavía no hay empleados cargados.</p>
      ) : (
        <ul className="border-t border-linea">
          {empleados?.map((empleado) =>
            conPinAbierto === empleado.id ? (
              <FormularioPin key={empleado.id} empleado={empleado} alTerminar={() => setConPinAbierto(null)} />
            ) : (
              <li key={empleado.id} className={`flex min-h-14 flex-wrap items-center gap-x-5 border-b border-linea py-2 ${empleado.activo ? '' : 'text-apagado'}`}>
                <span className="min-w-40 flex-1">
                  <span className="block font-semibold">{empleado.nombre}</span>
                  <span className={`block text-xs ${empleado.activo ? 'text-tenue' : ''}`}>{detalle(empleado, presentes.has(empleado.id))}</span>
                </span>
                {empleado.activo ? (
                  <>
                    <button
                      onClick={() => setConPinAbierto(empleado.id)}
                      className={`h-11 text-sm ${empleado.pin_hash ? 'text-tenue underline underline-offset-4 hover:text-tinta' : 'font-semibold text-acento hover:text-tinta'}`}
                    >
                      {empleado.pin_hash ? 'Cambiar PIN' : 'Poner PIN'}
                    </button>
                    <button
                      onClick={() => confirm(`¿Dar de baja a ${empleado.nombre}? Ya no aparece para elegir al abrir un turno.`) && void guardarEmpleado({ ...empleado, activo: false })}
                      className="h-11 text-sm text-tenue underline underline-offset-4 hover:text-tinta"
                    >
                      Dar de baja
                    </button>
                  </>
                ) : (
                  <button onClick={() => void guardarEmpleado({ ...empleado, activo: true })} className="h-11 text-sm font-semibold text-acento hover:text-tinta">
                    Reactivar
                  </button>
                )}
              </li>
            ),
          )}
        </ul>
      )}
    </div>
  )
}

function detalle(empleado: Empleado, enElTurno: boolean): string {
  if (!empleado.activo) return 'De baja · sus ventas y horas siguen en el historial'
  const pin = empleado.pin_hash ? 'Con PIN' : 'Sin PIN: cualquiera puede atender a su nombre'
  return enElTurno ? `${pin} · en el turno ahora` : pin
}

const LARGO_PIN = 4

function FormularioPin({ empleado, alTerminar }: { empleado: Empleado; alTerminar: () => void }) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)

  const guardar = async (nuevo: string | null) => {
    try {
      await ponerPin(empleado, nuevo)
      alTerminar()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar el PIN')
    }
  }

  const enviar = (evento: FormEvent) => {
    evento.preventDefault()
    if (pin.length === LARGO_PIN) void guardar(pin)
  }

  return (
    <li className="border-b border-linea bg-panel px-4 py-4">
      <form onSubmit={enviar} className="space-y-2">
        <div className="flex items-baseline justify-between">
          <span className="font-semibold">{empleado.nombre}</span>
          <span className="text-xs text-tenue">{empleado.pin_hash ? 'PIN nuevo' : 'PIN'}</span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-32">
            <input
              type="password"
              inputMode="numeric"
              autoComplete="off"
              autoFocus
              value={pin}
              onChange={(e) => {
                setPin(e.target.value.replace(/\D/g, '').slice(0, LARGO_PIN))
                setError(null)
              }}
              aria-label={`PIN de ${empleado.nombre}`}
              className={`${claseInput(error !== null)} tracking-[0.5em]`}
            />
          </div>
          <button type="submit" disabled={pin.length !== LARGO_PIN} className={`${botonPrimario} h-11 px-5`}>
            Guardar
          </button>
          <button type="button" onClick={alTerminar} className="h-11 text-sm text-tenue underline underline-offset-4 hover:text-tinta">
            Cancelar
          </button>
          {empleado.pin_hash && (
            <button type="button" onClick={() => void guardar(null)} className="ml-auto h-11 text-sm text-tenue underline underline-offset-4 hover:text-tinta">
              Quitar PIN
            </button>
          )}
        </div>
        {error ? <p className="text-sm text-error">{error}</p> : <p className="text-xs text-apagado">4 números. Lo elige la persona: nadie más tiene que saberlo.</p>}
      </form>
    </li>
  )
}
