import { describe, expect, it } from 'vitest'
import { colorDePersona, iniciales } from './personas'

describe('iniciales', () => {
  it('toma la primera letra del primer y del último nombre', () => {
    expect(iniciales('Ana María López')).toBe('AL')
  })
  it('con un solo nombre usa sus dos primeras letras', () => {
    expect(iniciales('leo')).toBe('LE')
  })
  it('sin nombre devuelve un signo', () => {
    expect(iniciales('   ')).toBe('?')
  })
})

describe('colorDePersona', () => {
  it('da siempre el mismo color para el mismo id', () => {
    expect(colorDePersona('abc-123')).toBe(colorDePersona('abc-123'))
  })
})
