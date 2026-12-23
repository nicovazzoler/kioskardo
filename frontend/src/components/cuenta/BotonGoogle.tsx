import { useEffect, useRef, useState } from 'react'
import { cargarGoogle } from '../../lib/google'

interface Props {
  clientId: string
  alEntrar: (credencial: string) => void
}

export function BotonGoogle({ clientId, alEntrar }: Props) {
  const contenedor = useRef<HTMLDivElement>(null)
  const [error, setError] = useState(false)
  // Google guarda el callback de initialize: con la ref, siempre llama al alEntrar del último render.
  const alEntrarActual = useRef(alEntrar)
  useEffect(() => {
    alEntrarActual.current = alEntrar
  })

  useEffect(() => {
    let vigente = true
    cargarGoogle().then(
      (google) => {
        if (!vigente || !contenedor.current) return
        google.initialize({ client_id: clientId, callback: ({ credential }) => alEntrarActual.current(credential) })
        google.renderButton(contenedor.current, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'signin_with', locale: 'es', width: 320 })
      },
      () => vigente && setError(true),
    )
    return () => {
      vigente = false
    }
  }, [clientId])

  if (error) return <p className="text-sm text-error">No se pudo cargar el botón de Google. Revisá la conexión y recargá la página.</p>
  // El botón es un iframe claro: con el color-scheme oscuro de la página, el navegador le pinta un fondo blanco opaco.
  return <div ref={contenedor} className="min-h-11 [color-scheme:light]" />
}
