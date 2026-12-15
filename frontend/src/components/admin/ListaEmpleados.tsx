import { useRef, useState, type FormEvent } from 'react'
import { useCajaAbierta } from '../../lib/cajas'
import { guardarEmpleado, ponerPin, useEmpleados } from '../../lib/empleados'
import { botonPrimario, claseInput } from '../../lib/estilos'
import type { Empleado } from '../../lib/modelos'
import { colorDePersona } from '../../lib/personas'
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
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-[26px] font-extrabold tracking-tight">Empleados</h1>
            <p className="text-sm text-tenue">
              {activos.length} activos{caja && ` · ${presentes.size} en el turno ahora`}
            </p>
          </div>
          {!agregando && (
            <button onClick={() => setAgregando(true)} className={`${botonPrimario} h-[42px] px-[18px] text-sm`}>
              Nuevo empleado
            </button>
          )}
        </div>

        {agregando && <NuevoEmpleado empleados={empleados ?? []} alTerminar={() => setAgregando(false)} />}

        {empleados && empleados.length === 0 ? (
          <p className="rounded-[20px] bg-tarjeta px-6 py-10 text-center text-tenue">
            Todavía no hay empleados. No tienen usuario: se los marca al abrir el turno y cada uno atiende con su PIN.
          </p>
        ) : (
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {activos.map((empleado, indice) => {
              const marcado = empleado.id === elegido?.id
              return (
                <li key={empleado.id} className="animate-sube" style={{ animationDelay: `${indice * 40}ms` }}>
                  <button
                    onClick={() => elegir(empleado.id)}
                    aria-pressed={marcado}
                    className={`flex w-full items-center gap-3 rounded-[14px] p-3.5 text-left transition hover:-translate-y-0.5 ${
                      marcado ? `${colorDePersona(empleado.id)} text-fondo` : 'bg-tarjeta'
                    }`}
                  >
                    <Avatar id={empleado.id} nombre={empleado.nombre} tamano={44} sobreSuColor={marcado} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{empleado.nombre}</span>
                      <Estado enElTurno={presentes.has(empleado.id)} sobreColor={marcado} />
                    </span>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${marcado ? 'bg-black/12' : empleado.pin_hash ? 'bg-elevado text-tinta-suave' : 'bg-damasco/12 text-damasco'}`}>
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
            <p className="text-sm text-tenue">
              Dados de baja · {deBaja.length} <span className="text-apagado">· sus ventas y horas siguen en el historial</span>
            </p>
            <ul className="flex flex-wrap gap-2">
              {deBaja.map((empleado) => (
                <li key={empleado.id}>
                  <button onClick={() => elegir(empleado.id)} className="flex h-10 items-center gap-2 rounded-full bg-tarjeta pr-4 pl-1.5 text-sm text-tenue hover:text-tinta">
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
        <aside ref={panel} className="scroll-mt-4 rounded-[24px] bg-panel p-6">
          <DetalleEmpleado key={elegido.id} empleado={elegido} enElTurno={presentes.has(elegido.id)} />
        </aside>
      )}
    </div>
  )
}

function Estado({ enElTurno, sobreColor }: { enElTurno: boolean; sobreColor: boolean }) {
  return (
    <span className={`flex items-center gap-1.5 text-xs ${sobreColor ? 'text-black/65' : 'text-tenue'}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${enElTurno ? (sobreColor ? 'bg-fondo' : 'bg-acento') : sobreColor ? 'bg-black/30' : 'bg-apagado'}`} />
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
    <form onSubmit={agregar} className="animate-sube rounded-2xl bg-tarjeta p-4">
      <div className="flex gap-2">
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
        <button type="submit" disabled={!nombre.trim()} className={`${botonPrimario} h-11 shrink-0 px-5 text-sm`}>
          Agregar
        </button>
        <button type="button" onClick={alTerminar} className="h-11 shrink-0 rounded-full px-3 text-sm text-tenue hover:bg-elevado hover:text-tinta">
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
          <h2 className="truncate text-2xl font-extrabold tracking-tight">{empleado.nombre}</h2>
          <p className="text-sm text-tenue">{!empleado.activo ? 'Dado de baja' : enElTurno ? 'En el turno ahora' : 'Fuera de turno'}</p>
        </div>
      </div>

      {empleado.activo && (
        <div className="flex flex-col gap-3">
          <p className="text-xs text-tenue">PIN para atender</p>
          {cambiandoPin ? (
            <FormularioPin empleado={empleado} alTerminar={() => setCambiandoPin(false)} />
          ) : (
            <>
              <div className="flex items-center gap-2.5" aria-hidden="true">
                {Array.from({ length: LARGO_PIN }, (_, i) => (
                  <span key={i} className={`h-3.5 w-3.5 rounded-full ${empleado.pin_hash ? 'bg-acento' : 'bg-elevado'}`} />
                ))}
                <span className={`ml-1 text-sm font-semibold ${empleado.pin_hash ? 'text-acento' : 'text-damasco'}`}>{empleado.pin_hash ? 'Puesto' : 'Sin PIN'}</span>
              </div>
              <p className="text-sm text-tenue">
                {empleado.pin_hash ? 'Se lo pide al elegirlo para atender y al abrir o cerrar la caja.' : 'Sin PIN, cualquiera puede atender a su nombre.'}
              </p>
              <div className="flex gap-2">
                <button onClick={() => setCambiandoPin(true)} className="h-11 rounded-full bg-elevado px-5 text-sm font-bold hover:bg-borde">
                  {empleado.pin_hash ? 'Cambiar PIN' : 'Poner PIN'}
                </button>
                {empleado.pin_hash && (
                  <button onClick={() => void ponerPin(empleado, null)} className="h-11 rounded-full px-4 text-sm font-semibold text-tenue hover:bg-elevado hover:text-tinta">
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
          <button onClick={() => void guardarEmpleado({ ...empleado, activo: true })} className="h-11 self-start rounded-full bg-elevado px-5 text-sm font-bold hover:bg-borde">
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
      <div className="flex gap-2">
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
        <button type="submit" disabled={pin.length !== LARGO_PIN} className="h-11 shrink-0 rounded-full bg-elevado px-5 text-sm font-bold hover:bg-borde disabled:opacity-40">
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
