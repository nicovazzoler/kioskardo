import { useState } from 'react'
import { CODIGO_DEMO, reiniciarDemo } from '../lib/demo'
import { rotulo } from '../lib/estilos'
import { useKiosko } from '../lib/kiosko'

export function AvisoDemo() {
  const kiosko = useKiosko()
  const [reiniciando, setReiniciando] = useState(false)
  if (!kiosko?.demo) return null

  const reiniciar = async () => {
    if (!confirm('¿Volver a los datos de muestra? Se borra lo que se cargó en la demo.')) return
    setReiniciando(true)
    try {
      await reiniciarDemo()
    } catch {
      alert('No se pudo reiniciar: se necesita conexión.')
    } finally {
      setReiniciando(false)
    }
  }

  return (
    <div className="flex shrink-0 items-center gap-3 border-b border-linea bg-panel px-4 py-2 text-sm md:px-6">
      <span className={`${rotulo} text-acento`}>Demo</span>
      <span className="min-w-0 flex-1 truncate text-tinta-suave">
        <span className="hidden lg:inline">Probá lo que quieras: cada noche vuelve a los datos de muestra. </span>
        Código de admin: <strong className="font-display text-tinta">{CODIGO_DEMO}</strong>
      </span>
      <button onClick={reiniciar} disabled={reiniciando} className="h-8 shrink-0 text-tenue underline underline-offset-4 hover:text-tinta disabled:opacity-40">
        {reiniciando ? 'Reiniciando…' : 'Reiniciar'}
      </button>
    </div>
  )
}
