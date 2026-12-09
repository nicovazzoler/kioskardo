import { describe, expect, it } from 'vitest'
import { resolverAtiende, vendidoPorEmpleado } from './atiende'
import type { Presencia, Venta } from './modelos'

function presencia(empleado_id: string, salida: string | null = null): Presencia {
  return { id: `${empleado_id}-${salida}`, caja_id: 'c1', empleado_id, entrada: '2026-12-09T11:00:00Z', salida }
}

const ana = presencia('ana')
const juan = presencia('juan')
const anaSeFue = presencia('ana', '2026-12-09T13:00:00Z')

describe('resolverAtiende', () => {
  it('vale lo elegido si la persona sigue en el turno', () => {
    expect(resolverAtiende({ caja_id: 'c1', empleado_id: 'juan' }, 'c1', [ana, juan]).empleadoId).toBe('juan')
  })

  it('con una sola persona en el turno atiende ella sin elegir', () => {
    expect(resolverAtiende(null, 'c1', [anaSeFue, juan])).toEqual({ empleadoId: 'juan', presentes: ['juan'] })
  })

  it('si se fue quien atendía y quedan dos, hay que elegir', () => {
    const quedan = [anaSeFue, juan, presencia('marta')]
    expect(resolverAtiende({ caja_id: 'c1', empleado_id: 'ana' }, 'c1', quedan).empleadoId).toBeNull()
  })

  it('lo elegido en otro turno no vale', () => {
    expect(resolverAtiende({ caja_id: 'c0', empleado_id: 'juan' }, 'c1', [ana, juan]).empleadoId).toBeNull()
  })

  it('sin nadie en el turno no atiende nadie', () => {
    expect(resolverAtiende(null, 'c1', [])).toEqual({ empleadoId: null, presentes: [] })
  })
})

describe('vendidoPorEmpleado', () => {
  const venta = (empleado_id: string | null, total: number, anulada = false) => ({ empleado_id, total, anulada }) as Venta

  it('suma por persona sin las anuladas ni las ventas sin nadie', () => {
    const vendido = vendidoPorEmpleado([venta('ana', 1000), venta('ana', 500), venta('ana', 900, true), venta('juan', 200), venta(null, 300)])
    expect(Object.fromEntries(vendido)).toEqual({ ana: { total: 1500, ventas: 2 }, juan: { total: 200, ventas: 1 } })
  })
})
