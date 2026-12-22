import { pedirApi } from './api'
import type { Dispositivo, Uso } from './dispositivo'
import { entrarConToken } from './locales'

export interface Local {
  id: string
  nombre: string
  direccion: string | null
  rol: 'duenio' | 'encargado'
  dispositivos: number
}

export interface Cuenta {
  usuario: { nombre: string; email: string }
  locales: Local[]
  admin: boolean
  // El local que pidió y todavía no se dio de alta.
  solicitud: { nombre: string; direccion: string | null } | null
}

export interface SolicitudDelSistema {
  id: string
  nombre: string
  direccion: string | null
  email: string
  persona: string
  creado_en: string
}

export interface LocalDelSistema {
  id: string
  nombre: string
  direccion: string | null
  duenios: string[]
  invitados: string[]
  dispositivos: number
  usado_en: string | null
  creado_en: string
  de_baja_en: string | null
}

// La credencial es el ID token que devuelve el botón de Google: vale una hora.
export function entrarConGoogle(credencial: string): Promise<Cuenta> {
  return pedirApi<Cuenta>('/cuenta/google', { method: 'POST', body: JSON.stringify({ credencial }) })
}

// Una solicitud por cuenta: pedir de nuevo la actualiza. 409 si ya tiene un local.
export function pedirLocal(credencial: string, nombre: string, direccion: string | null): Promise<Cuenta> {
  return pedirApi<Cuenta>('/cuenta/solicitudes', { method: 'POST', body: JSON.stringify({ credencial, nombre, direccion }) })
}

export async function vincularDispositivo(credencial: string, kioskoId: string, nombre: string, uso: Uso): Promise<Dispositivo> {
  const { token, dispositivo } = await pedirApi<{ token: string; dispositivo: Dispositivo }>('/cuenta/dispositivos', {
    method: 'POST',
    body: JSON.stringify({ credencial, kiosko_id: kioskoId, nombre, uso }),
  })
  await entrarConToken(token, dispositivo)
  return dispositivo
}

export function listarLocalesDelSistema(credencial: string): Promise<LocalDelSistema[]> {
  return pedirApi<LocalDelSistema[]>('/sistema/locales/listar', { method: 'POST', body: JSON.stringify({ credencial }) })
}

export function crearLocal(credencial: string, datos: { nombre: string; direccion: string | null; email_duenio: string }) {
  return pedirApi<LocalDelSistema>('/sistema/locales', { method: 'POST', body: JSON.stringify({ credencial, ...datos }) })
}

export function cambiarBaja(credencial: string, kioskoId: string, deBaja: boolean): Promise<LocalDelSistema> {
  return pedirApi<LocalDelSistema>(`/sistema/locales/${kioskoId}/${deBaja ? 'baja' : 'reactivar'}`, {
    method: 'POST',
    body: JSON.stringify({ credencial }),
  })
}

export function listarSolicitudes(credencial: string): Promise<SolicitudDelSistema[]> {
  return pedirApi<SolicitudDelSistema[]>('/sistema/solicitudes/listar', { method: 'POST', body: JSON.stringify({ credencial }) })
}

export function aprobarSolicitud(credencial: string, id: string): Promise<LocalDelSistema> {
  return pedirApi<LocalDelSistema>(`/sistema/solicitudes/${id}/aprobar`, { method: 'POST', body: JSON.stringify({ credencial }) })
}

export function descartarSolicitud(credencial: string, id: string): Promise<void> {
  return pedirApi<void>(`/sistema/solicitudes/${id}/descartar`, { method: 'POST', body: JSON.stringify({ credencial }) })
}
