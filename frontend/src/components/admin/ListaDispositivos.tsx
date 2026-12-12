import { useCallback, useEffect, useState } from 'react'
import { desvincular, listarDispositivos, nombreDelUso, type Dispositivo } from '../../lib/dispositivo'
import { rotulo } from '../../lib/estilos'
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
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">Dispositivos</h1>
        <p className="mt-1 text-sm text-tenue">Vinculados a {local}. Para sumar uno, entrá con Google en ese dispositivo.</p>
      </div>

      {error && <p className="text-sm text-error">Para ver y desvincular dispositivos hace falta internet.</p>}

      <ul className="border-t border-linea">
        {dispositivos?.map((d) => (
          <li key={d.id} className="flex min-h-16 items-center justify-between gap-4 border-b border-linea py-3">
            <div className="min-w-0">
              <p className="truncate font-semibold">{d.nombre}</p>
              <p className="text-sm text-tenue">
                {nombreDelUso(d.uso)} · {cuandoSeUso(d.usado_en)}
              </p>
            </div>
            {d.este ? (
              <span className={`${rotulo} text-acento`}>Este</span>
            ) : confirmando === d.id ? (
              <div className="flex shrink-0 gap-3 text-sm">
                <button onClick={() => setConfirmando(null)} className="text-tenue hover:text-tinta">
                  Cancelar
                </button>
                <button onClick={() => void confirmar(d.id)} className="font-semibold text-error hover:text-tinta">
                  Sí, desvincular
                </button>
              </div>
            ) : (
              <button onClick={() => setConfirmando(d.id)} className="shrink-0 text-sm font-semibold text-tinta-suave hover:text-tinta">
                Desvincular
              </button>
            )}
          </li>
        ))}
      </ul>

      <p className="text-sm text-tenue">
        Desvincular cierra la sesión de ese dispositivo apenas tenga internet; lo que vendió sin conexión se sube igual. Si roban uno, se hace desde cualquier
        otro.
      </p>
    </div>
  )
}
