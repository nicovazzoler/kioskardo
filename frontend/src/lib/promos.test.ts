import { describe, expect, it } from 'vitest'
import { formatearPesosCorto } from './dinero'
import { hoyArgentina } from './fechas'
import type { Promo } from './modelos'
import { describirRegla, estaVigente } from './promos'

const base: Promo = {
  id: '1',
  nombre: '2x1 en alfajores',
  tipo: 'lleva_paga',
  lleva: 2,
  paga: 1,
  cantidad: null,
  precio: null,
  porcentaje: null,
  hasta: null,
  activa: true,
  todos_los_locales: false,
  productos: [{ producto_id: 'a', cantidad: 1 }],
}

describe('estaVigente', () => {
  it('vale hasta el último día incluido', () => {
    expect(estaVigente({ ...base, hasta: '2026-12-09' }, '2026-12-09')).toBe(true)
    expect(estaVigente({ ...base, hasta: '2026-12-08' }, '2026-12-09')).toBe(false)
    expect(estaVigente(base, '2030-01-01')).toBe(true)
  })

  it('apagada o sin productos no vale', () => {
    expect(estaVigente({ ...base, activa: false }, '2026-12-09')).toBe(false)
    expect(estaVigente({ ...base, productos: [] }, '2026-12-09')).toBe(false)
  })
})

describe('hoyArgentina', () => {
  it('a las 23:50 de Argentina todavía es el mismo día, aunque en UTC ya sea el siguiente', () => {
    expect(hoyArgentina(new Date('2026-12-10T02:50:00Z'))).toBe('2026-12-09')
  })
})

describe('describirRegla', () => {
  it('arma el texto de cada tipo', () => {
    expect(describirRegla(base)).toBe('Lleva 2, paga 1')
    expect(describirRegla({ ...base, tipo: 'cantidad_precio', cantidad: 3, precio: 650000 })).toBe(`3 por ${formatearPesosCorto(650000)}`)
    expect(describirRegla({ ...base, tipo: 'porcentaje', porcentaje: 20 })).toBe('20% menos')
    expect(describirRegla({ ...base, tipo: 'combo', precio: 690000 })).toBe(`Combo por ${formatearPesosCorto(690000)}`)
  })
})
