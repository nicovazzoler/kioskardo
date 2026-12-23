import { useEffect, useState } from 'react'

export interface ConfigServidor {
  google_client_id: string | null
  clave: boolean
  demo: boolean
  contacto: string | null
  sentry_dsn: string | null
}

let pedido: Promise<ConfigServidor> | null = null

// Se pide una vez por carga de la página; si falla, se vuelve a intentar en el próximo uso.
export function leerConfig(): Promise<ConfigServidor> {
  pedido ??= fetch('/api/config')
    .then((respuesta) => {
      if (!respuesta.ok) throw new Error(`config: ${respuesta.status}`)
      return respuesta.json() as Promise<ConfigServidor>
    })
    .catch((error: unknown) => {
      pedido = null
      throw error
    })
  return pedido
}

// undefined mientras carga; null si no hay conexión con el servidor.
export function useConfig(): ConfigServidor | null | undefined {
  const [config, setConfig] = useState<ConfigServidor | null>()
  useEffect(() => {
    leerConfig().then(setConfig, () => setConfig(null))
  }, [])
  return config
}
