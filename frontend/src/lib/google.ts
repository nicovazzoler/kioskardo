// Lo poco que se usa de Google Identity Services (https://accounts.google.com/gsi/client).
interface GoogleId {
  initialize(opciones: { client_id: string; callback: (respuesta: { credential: string }) => void }): void
  renderButton(contenedor: HTMLElement, opciones: Record<string, string | number>): void
  disableAutoSelect(): void
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } }
  }
}

let carga: Promise<GoogleId> | null = null

export function cargarGoogle(): Promise<GoogleId> {
  carga ??= new Promise<GoogleId>((resolver, rechazar) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = () => (window.google ? resolver(window.google.accounts.id) : rechazar(new Error('Google no cargó')))
    script.onerror = () => {
      carga = null
      script.remove()
      rechazar(new Error('Google no cargó'))
    }
    document.head.append(script)
  })
  return carga
}
