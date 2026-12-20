import type { ReactNode } from 'react'

export interface PropsIcono {
  tamano?: number
}

// Íconos de trazo: toman el color del texto que los rodea.
export function Icono({ tamano = 20, children }: PropsIcono & { children: ReactNode }) {
  return (
    <svg aria-hidden="true" width={tamano} height={tamano} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  )
}

export const IconoVenta = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 8H6.2" />
    <circle cx="9" cy="20" r="1.3" />
    <circle cx="17" cy="20" r="1.3" />
  </Icono>
)

export const IconoInventario = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z" />
    <path d="M3 7.5 12 12l9-4.5M12 12v9" />
  </Icono>
)

export const IconoPromo = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" />
    <circle cx="7.5" cy="7.5" r="1.4" />
  </Icono>
)

export const IconoLista = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5M9 13h6M9 17h4" />
  </Icono>
)

export const IconoCaja = (p: PropsIcono) => (
  <Icono {...p}>
    <rect x="2.5" y="6" width="19" height="12" rx="2" />
    <circle cx="12" cy="12" r="2.6" />
    <path d="M6 9.5v5M18 9.5v5" />
  </Icono>
)

export const IconoAjustes = (p: PropsIcono) => (
  <Icono {...p}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
  </Icono>
)

export const IconoBuscar = (p: PropsIcono) => (
  <Icono {...p}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m20 20-4.2-4.2" />
  </Icono>
)

export const IconoCamara = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M4 8h3l1.6-2.5h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
    <circle cx="12" cy="13" r="3.5" />
  </Icono>
)

export const IconoBasura = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
  </Icono>
)

export const IconoRecibo = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
    <path d="M9 8h6M9 12h6" />
  </Icono>
)

export const IconoPantalla = (p: PropsIcono) => (
  <Icono {...p}>
    <rect x="3" y="4" width="18" height="12" rx="2" />
    <path d="M8 20h8M12 16v4" />
  </Icono>
)

export const IconoTilde = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Icono>
)

export const IconoCandado = (p: PropsIcono) => (
  <Icono {...p}>
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </Icono>
)

export const IconoEfectivo = (p: PropsIcono) => (
  <Icono {...p}>
    <rect x="3" y="7" width="18" height="10" rx="1.5" />
    <circle cx="12" cy="12" r="2.5" />
    <path d="M6.5 10v4M17.5 10v4" />
  </Icono>
)

export const IconoTarjeta = (p: PropsIcono) => (
  <Icono {...p}>
    <rect x="3" y="5.5" width="18" height="13" rx="2" />
    <path d="M3 10h18M7 15h4" />
  </Icono>
)

export const IconoTransferencia = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M4 8h13l-3-3M20 16H7l3 3" />
  </Icono>
)

export const IconoQr = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2" />
  </Icono>
)

export const IconoEscanear = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M4 7V4h3M17 4h3v3M20 17v3h-3M7 20H4v-3M7 12h10" />
  </Icono>
)

export const IconoCelular = (p: PropsIcono) => (
  <Icono {...p}>
    <path d="M7 3h10v18H7zM11 18h2" />
  </Icono>
)
