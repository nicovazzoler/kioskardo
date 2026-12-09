import { pedirApi } from './api'

export interface Miembro {
  email: string
  // null mientras la invitación no se usó.
  nombre: string | null
  rol: 'duenio' | 'encargado'
  pendiente: boolean
}

export function listarMiembros(): Promise<Miembro[]> {
  return pedirApi<Miembro[]>('/miembros')
}

// La credencial es la del dueño, recién confirmada con Google.
export function sumarEncargado(credencial: string, email: string): Promise<Miembro[]> {
  return pedirApi<Miembro[]>('/miembros/encargados', { method: 'POST', body: JSON.stringify({ credencial, email }) })
}

export function quitarEncargado(credencial: string, email: string): Promise<Miembro[]> {
  return pedirApi<Miembro[]>('/miembros/encargados/quitar', { method: 'POST', body: JSON.stringify({ credencial, email }) })
}
