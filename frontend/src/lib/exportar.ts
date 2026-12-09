import { ErrorApi } from './api'
import { leerToken } from './sesion'

// Es un archivo y no JSON: no pasa por pedirApi.
export async function descargarDatos() {
  const token = leerToken()
  const respuesta = await fetch('/api/exportar', { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  if (!respuesta.ok) throw new ErrorApi(respuesta.status, await respuesta.text())
  const nombre = /filename="([^"]+)"/.exec(respuesta.headers.get('Content-Disposition') ?? '')?.[1] ?? 'kioskardo.xlsx'
  const url = URL.createObjectURL(await respuesta.blob())
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombre
  enlace.click()
  // Revocarla en el acto puede cortar la descarga en algunos navegadores.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
