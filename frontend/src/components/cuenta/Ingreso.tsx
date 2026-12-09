import { useState } from 'react'
import { useConfig } from '../../lib/config'
import { IngresoClave } from '../IngresoClave'
import { EntrarConGoogle } from './EntrarConGoogle'

// Lo que se muestra cuando el servidor pide entrar: Google si está configurado, si no la clave.
export function Ingreso() {
  const config = useConfig()
  const [conClave, setConClave] = useState(false)

  if (config === undefined) return <div className="fixed inset-0 z-[60] bg-fondo" />
  if (config?.google_client_id && !conClave) {
    return <EntrarConGoogle clientId={config.google_client_id} alUsarClave={config.clave ? () => setConClave(true) : undefined} />
  }
  return <IngresoClave />
}
