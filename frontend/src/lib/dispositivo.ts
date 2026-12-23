import { useSyncExternalStore } from 'react'
import { pedirApi } from './api'
import { leerToken } from './sesion'

export type Uso = 'caja' | 'pantalla' | 'escaner' | 'personal'

export interface Dispositivo {
  id: string
  nombre: string
  uso: Uso
  usado_en: string
  este: boolean
}

export const USOS: { uso: Uso; nombre: string; descripcion: string }[] = [
  { uso: 'caja', nombre: 'Caja', descripcion: 'Vende, cobra y lleva el turno.' },
  { uso: 'pantalla', nombre: 'Pantalla del cliente', descripcion: 'Muestra la venta, el total y el vuelto.' },
  { uso: 'escaner', nombre: 'Escáner', descripcion: 'Lee códigos con la cámara y los manda a la caja.' },
  { uso: 'personal', nombre: 'Mi celular', descripcion: 'Del dueño o encargado, para ver Admin desde cualquier lado.' },
]

export function nombreDelUso(uso: Uso): string {
  return USOS.find((u) => u.uso === uso)?.nombre ?? uso
}

// Pantalla y escáner tienen su página a pantalla completa; caja y celular usan la app entera.
export function rutaDelUso(uso: Uso): string {
  return uso === 'pantalla' ? '/pantalla' : uso === 'escaner' ? '/escaner' : '/'
}

// Los tokens de dispositivo empiezan con "d1." (backend/app/cuentas.py). Los de la clave, no.
export function esTokenDeDispositivo(token: string | null): boolean {
  return !!token?.startsWith('d1.')
}

const CLAVE = 'kioskardo:dispositivo'
const oyentes = new Set<() => void>()
let guardado = leerGuardado()

function leerGuardado(): Dispositivo | null {
  try {
    const texto = localStorage.getItem(CLAVE)
    return texto ? (JSON.parse(texto) as Dispositivo) : null
  } catch {
    return null
  }
}

// Se guarda en el dispositivo para que Ajustes sepa qué es aunque no haya conexión.
export function guardarEsteDispositivo(dispositivo: Dispositivo | null) {
  guardado = dispositivo
  try {
    if (dispositivo) localStorage.setItem(CLAVE, JSON.stringify(dispositivo))
    else localStorage.removeItem(CLAVE)
  } catch {
    // Sin almacenamiento dura hasta recargar la página.
  }
  oyentes.forEach((oyente) => oyente())
}

export function esteDispositivo(): Dispositivo | null {
  return esTokenDeDispositivo(leerToken()) ? guardado : null
}

export function useEsteDispositivo(): Dispositivo | null {
  return useSyncExternalStore(
    (oyente) => {
      oyentes.add(oyente)
      return () => oyentes.delete(oyente)
    },
    esteDispositivo,
  )
}

export async function listarDispositivos(): Promise<Dispositivo[]> {
  const dispositivos = await pedirApi<Dispositivo[]>('/dispositivos')
  const este = dispositivos.find((d) => d.este)
  if (este) guardarEsteDispositivo(este)
  return dispositivos
}

export async function cambiarEsteDispositivo(datos: { nombre: string; uso: Uso }) {
  guardarEsteDispositivo({ ...(await pedirApi<Dispositivo>('/dispositivos/este', { method: 'PUT', body: JSON.stringify(datos) })), este: true })
}

export function desvincular(id: string): Promise<Dispositivo> {
  return pedirApi<Dispositivo>(`/dispositivos/${id}/desvincular`, { method: 'POST' })
}
