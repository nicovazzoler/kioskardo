import { useRef, useState, type FormEvent } from 'react'
import { useCajaAbierta } from '../../lib/cajas'
import { guardarEmpleado, ponerPin, useEmpleados } from '../../lib/empleados'
import { accionChica, claseInput, rotulo } from '../../lib/estilos'
import type { Empleado } from '../../lib/modelos'
import { normalizar } from '../../lib/texto'
import { usePresencias } from '../../lib/turnos'
import { nuevoId } from '../../lib/uuid'
import { Avatar } from '../Avatar'

const LARGO_PIN = 4

export function ListaEmpleados() {
  const empleados = useEmpleados()
  const caja = useCajaAbierta()
  const presencias = usePresencias(caja?.id)
  const [elegidoId, setElegidoId] = useState<string | null>(null)
  const [agregando, setAgregando] = useState(false)
  const panel = useRef<HTMLElement>(null)
  const presentes = new Set((presencias ?? []).filter((p) => p.salida === null).map((p) => p.empleado_id))

  // En una columna el panel queda abajo de la lista: se baja hasta él para que se vea qué se eligió.
  const elegir = (id: string) => {
    setElegidoId(id)
    if (window.matchMedia('(max-width: 1023px)').matches) requestAnimationFrame(() => panel.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  const activos = empleados?.filter((e) => e.activo) ?? []
  const deBaja = empleados?.filter((e) => !e.activo) ?? []
  const elegido = empleados?.find((e) => e.id === elegidoId) ?? activos[0] ?? null

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-[34px] leading-tight">Empleados</h1>
            <p className="text-sm text-tenue">
              {activos.length} activos{caja && ` · ${presentes.size} en el turno ahora`}
            </p>
          </div>
          {!agregando && (
            <button onClick={() => setAgregando(true)} className={accionChica}>
              + Nuevo empleado
            </button>
          )}
        </div>

        {agregando && <NuevoEmpleado empleados={empleados ?? []} alTerminar={() => setAgregando(false)} />}

        {empleados && empleados.length === 0 ? (
          <p className="text-tenue">
            Todavía no hay empleados. No tienen usuario: se los marca al abrir el turno y cada uno atiende con su PIN.
          </p>
        ) : (
          <ul className="grid grid-cols-1 gap-x-10 2xl:grid-cols-2">
            {activos.map((empleado, indice) => {
              const marcado = empleado.id === elegido?.id
              return (
                <li key={empleado.id} className="animate-sube" style={{ animationDelay: `${indice * 40}ms` }}>
                  <button
                    onClick={() => elegir(empleado.id)}
                    aria-pressed={marcado}
                    className={`-mx-2 flex min-h-14 w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition hover:bg-elevado ${marcado ? 'text-acento' : ''}`}
                  >
                    <Avatar id={empleado.id} nombre={empleado.nombre} tamano={36} />
                    <span className="flex min-w-0 shrink flex-col">
                      <span className={`break-words ${marcado ? 'font-display text-[22px] leading-tight italic' : 'font-semibold'}`}>{empleado.nombre}</span>
                      <Estado enElTurno={presentes.has(empleado.id)} />
                    </span>
                    <span aria-hidden="true" className="puntos" />
                    <span className={`shrink-0 font-mono text-[11px] tracking-[0.08em] uppercase ${empleado.pin_hash ? 'text-tenue' : 'text-damasco'}`}>
                      {empleado.pin_hash ? 'Con PIN' : 'Sin PIN'}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        {deBaja.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className={`${rotulo} text-tenue`}>
              Dados de baja · {deBaja.length} <span className="text-apagado">· sus ventas y horas siguen en el historial</span>
            </p>
            <ul className="flex flex-wrap gap-x-5 gap-y-1">
              {deBaja.map((empleado) => (
                <li key={empleado.id}>
                  <button onClick={() => elegir(empleado.id)} className="flex min-h-10 items-center gap-2 text-sm text-tenue hover:text-tinta">
                    <Avatar id={empleado.id} nombre={empleado.nombre} tamano={28} />
                    {empleado.nombre}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {elegido && (
        <aside ref={panel} className="papel scroll-mt-4 rotate-[0.6deg] px-6 pt-6 pb-7">
          <DetalleEmpleado key={elegido.id} empleado={elegido} enElTurno={presentes.has(elegido.id)} />
        </aside>
      )}
    </div>
  )
}

function Estado({ enElTurno }: { enElTurno: boolean }) {
  return (
    <span className="flex items-center gap-1.5 text-xs text-tenue">
      <span className={`h-1.5 w-1.5 rounded-full ${enElTurno ? 'bg-ok' : 'bg-apagado'}`} />
      {enElTurno ? 'En el turno ahora' : 'Fuera de turno'}
    </span>
  )
}

function NuevoEmpleado({ empleados, alTerminar }: { empleados: Empleado[]; alTerminar: () => void }) {
  const [nombre, setNombre] = useState('')
  const [error, setError] = useState<string | null>(null)

  const agregar = async (evento: FormEvent) => {
    evento.preventDefault()
    const limpio = nombre.trim().replace(/\s+/g, ' ')
    if (!limpio) return
    if (empleados.some((e) => normalizar(e.nombre) === normalizar(limpio))) return setError('Ya hay un empleado con ese nombre')
    await guardarEmpleado({ id: nuevoId(), nombre: limpio, activo: true, pin_hash: null })
    alTerminar()
  }

  return (
    <form onSubmit={agregar} className="animate-sube">
      <div className="flex items-end gap-4">
        <input
          autoFocus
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
        <button type="submit" disabled={!nombre.trim()} className={`${accionChica} shrink-0 text-acento!`}>
          Agregar
        </button>
        <button type="button" onClick={alTerminar} className={`${accionChica} shrink-0`}>
          Cancelar
        </button>
      </div>
      {error ? <p className="mt-1.5 text-sm text-error">{error}</p> : <p className="mt-1.5 text-xs text-apagado">No tienen usuario: se los marca al abrir el turno y cada uno atiende con su PIN.</p>}
    </form>
  )
}

function DetalleEmpleado({ empleado, enElTurno }: { empleado: Empleado; enElTurno: boolean }) {
  const [cambiandoPin, setCambiandoPin] = useState(false)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3.5">
        <span className="animate-pop">
          <Avatar id={empleado.id} nombre={empleado.nombre} tamano={56} />
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-[34px] leading-none break-words">{empleado.nombre}</h2>
          <p className="text-sm text-tenue">{!empleado.activo ? 'Dado de baja' : enElTurno ? 'En el turno ahora' : 'Fuera de turno'}</p>
        </div>
      </div>

      {empleado.activo && (
        <div className="flex flex-col gap-3">
          <p className={`${rotulo} text-tenue`}>PIN para atender</p>
          {cambiandoPin ? (
            <FormularioPin empleado={empleado} alTerminar={() => setCambiandoPin(false)} />
          ) : (
            <>
              <div className="flex items-center gap-2.5" aria-hidden="true">
                {Array.from({ length: LARGO_PIN }, (_, i) => (
                  <span key={i} className={`h-3.5 w-3.5 rounded-full ${empleado.pin_hash ? 'bg-acento' : 'bg-elevado'}`} />
                ))}
                <span className={`ml-1 text-sm font-semibold ${empleado.pin_hash ? 'text-ok' : 'text-damasco'}`}>{empleado.pin_hash ? 'Puesto' : 'Sin PIN'}</span>
              </div>
              <p className="text-sm text-tenue">
                {empleado.pin_hash ? 'Se lo pide al elegirlo para atender y al abrir o cerrar la caja.' : 'Sin PIN, cualquiera puede atender a su nombre.'}
              </p>
              <div className="flex gap-6">
                <button onClick={() => setCambiandoPin(true)} className={accionChica}>
                  {empleado.pin_hash ? 'Cambiar PIN' : 'Poner PIN'}
                </button>
                {empleado.pin_hash && (
                  <button onClick={() => void ponerPin(empleado, null)} className={accionChica}>
                    Quitar PIN
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {empleado.activo ? (
        <button
          onClick={() => confirm(`¿Dar de baja a ${empleado.nombre}? Ya no aparece para elegir al abrir un turno.`) && void guardarEmpleado({ ...empleado, activo: false })}
          className="self-start text-sm text-tenue underline underline-offset-4 hover:text-tinta"
        >
          Dar de baja
        </button>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-tenue">Sus ventas y horas siguen en el historial.</p>
          <button onClick={() => void guardarEmpleado({ ...empleado, activo: true })} className={`${accionChica} self-start`}>
            Reactivar
          </button>
        </div>
      )}
    </div>
  )
}

function FormularioPin({ empleado, alTerminar }: { empleado: Empleado; alTerminar: () => void }) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)

  const enviar = async (evento: FormEvent) => {
    evento.preventDefault()
    if (pin.length !== LARGO_PIN) return
    try {
      await ponerPin(empleado, pin)
      alTerminar()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar el PIN')
    }
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-2.5">
      <div className="flex items-end gap-4">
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
          aria-label={`PIN nuevo de ${empleado.nombre}`}
          placeholder="PIN nuevo"
          className={`${claseInput(error !== null)} tracking-[0.5em] placeholder:tracking-normal`}
        />
        <button type="submit" disabled={pin.length !== LARGO_PIN} className={`${accionChica} shrink-0`}>
          Guardar
        </button>
      </div>
      {error ? <p className="text-sm text-error">{error}</p> : <p className="text-xs text-apagado">4 números. Lo elige la persona: nadie más tiene que saberlo.</p>}
      <button type="button" onClick={alTerminar} className="self-start text-sm text-tenue underline underline-offset-4 hover:text-tinta">
        Cancelar
      </button>
    </form>
  )
}
