import { useCallback, useEffect, useState } from 'react'
import { desvincular, listarDispositivos, nombreDelUso, type Dispositivo, type Uso } from '../../lib/dispositivo'
import { IconoCaja, IconoCelular, IconoEscanear, IconoPantalla } from '../Iconos'
import { cuandoSeUso } from '../../lib/fechas'

export function ListaDispositivos({ local }: { local: string }) {
  // null: todavía no llegó o no hay conexión (se distingue con error).
  const [dispositivos, setDispositivos] = useState<Dispositivo[] | null>(null)
  const [error, setError] = useState(false)
  const [confirmando, setConfirmando] = useState<string | null>(null)

  const cargar = useCallback(() => {
    listarDispositivos().then(
      (lista) => {
        setDispositivos(lista)
        setError(false)
      },
      () => setError(true),
    )
  }, [])

  useEffect(cargar, [cargar])

  const confirmar = async (id: string) => {
    try {
      await desvincular(id)
      setConfirmando(null)
      cargar()
    } catch {
      setError(true)
    }
  }

  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="text-lg font-extrabold tracking-tight">Dispositivos</h2>
        <p className="text-sm text-tenue">Vinculados a {local}. Para sumar uno, entrá con Google en ese dispositivo.</p>
      </div>

      {error && <p className="text-sm text-error">Para ver y desvincular dispositivos hace falta internet.</p>}

      <ul className="flex flex-col gap-1.5">
        {dispositivos?.map((d) => (
          <li key={d.id} className="flex min-h-14 items-center gap-3 rounded-xl bg-tarjeta px-3 py-2">
            <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-elevado text-tinta-suave">
              <IconoDelUso uso={d.uso} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">
                {d.nombre}
                {d.este && <span className="ml-2 rounded-full bg-acento px-2 py-0.5 align-middle text-[11px] font-bold text-fondo">Este</span>}
              </p>
              <p className="text-sm text-tenue">
                {nombreDelUso(d.uso)} · {cuandoSeUso(d.usado_en)}
              </p>
            </div>
            {d.este ? null : confirmando === d.id ? (
              <div className="flex shrink-0 gap-1.5 text-sm">
                <button onClick={() => setConfirmando(null)} className="h-9 rounded-full px-3 text-tenue hover:bg-elevado hover:text-tinta">
                  Cancelar
                </button>
                <button onClick={() => void confirmar(d.id)} className="h-9 rounded-full bg-error px-3 font-bold text-fondo">
                  Sí, desvincular
                </button>
              </div>
            ) : (
              <button onClick={() => setConfirmando(d.id)} className="h-9 shrink-0 rounded-full px-3 text-sm font-semibold text-tenue hover:bg-elevado hover:text-tinta">
                Desvincular
              </button>
            )}
          </li>
        ))}
      </ul>

      <p className="text-xs text-apagado">
        Desvincular cierra la sesión de ese dispositivo apenas tenga internet; lo que vendió sin conexión se sube igual. Si roban uno, se hace desde cualquier
        otro.
      </p>
    </section>
  )
}

function IconoDelUso({ uso }: { uso: Uso }) {
  if (uso === 'pantalla') return <IconoPantalla tamano={18} />
  if (uso === 'escaner') return <IconoEscanear tamano={18} />
  if (uso === 'personal') return <IconoCelular tamano={18} />
  return <IconoCaja tamano={18} />
}
