import type { ReactNode } from 'react'
import type { Uso } from '../../lib/dispositivo'
import { IconoCaja, IconoCelular, IconoEscanear, IconoPantalla } from '../Iconos'

// Clases enteras: Tailwind solo genera las que encuentra escritas así.
export const ESTILO_USO: Record<Uso, { color: string; suave: string; icono: ReactNode }> = {
  caja: { color: 'bg-salvia', suave: 'bg-salvia/12', icono: <IconoCaja tamano={20} /> },
  pantalla: { color: 'bg-celeste', suave: 'bg-celeste/12', icono: <IconoPantalla tamano={20} /> },
  escaner: { color: 'bg-lavanda', suave: 'bg-lavanda/12', icono: <IconoEscanear tamano={20} /> },
  personal: { color: 'bg-rosa', suave: 'bg-rosa/12', icono: <IconoCelular tamano={20} /> },
}
