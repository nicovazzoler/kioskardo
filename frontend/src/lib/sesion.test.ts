import { describe, expect, it } from 'vitest'
import { kioskoDelToken } from './sesion'

const token = (contenido: object) => `${btoa(JSON.stringify(contenido)).replaceAll('+', '-').replaceAll('/', '_')}.firma`

describe('kioskoDelToken', () => {
  it('lee el kiosko del contenido del token', () => {
    expect(kioskoDelToken(token({ vence: 1, kiosko: 'abc-123' }))).toBe('abc-123')
  })

  it('los tokens viejos sin kiosko y los que no se entienden dan null', () => {
    expect(kioskoDelToken(token({ vence: 1 }))).toBeNull()
    expect(kioskoDelToken('cualquier-cosa')).toBeNull()
  })
})
