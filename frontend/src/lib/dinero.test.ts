import { describe, expect, it } from 'vitest'
import { centavosATexto, conMiles, formatearPesosCorto, MAXIMO_CENTAVOS, parsearPesos, sinMiles } from './dinero'

describe('parsearPesos', () => {
  it.each([
    ['1500', 150000],
    ['1500,50', 150050],
    ['1500.5', 150050],
    ['1.500', 150000],
    ['1.500,50', 150050],
    ['1.500.000', 150000000],
    ['$ 2.300', 230000],
    ['0,99', 99],
  ])('%s -> %i centavos', (texto, esperado) => {
    expect(parsearPesos(texto)).toBe(esperado)
  })

  it('acepta hasta el máximo y nada más arriba', () => {
    expect(parsearPesos('999.999.999.999,99')).toBe(MAXIMO_CENTAVOS)
    expect(parsearPesos('1.000.000.000.000')).toBeNull()
    expect(parsearPesos('99999999999999')).toBeNull()
  })

  it.each(['', 'abc', '1,2,3', '-5', '12,345'])('"%s" es inválido', (texto) => {
    expect(parsearPesos(texto)).toBeNull()
  })
})

describe('centavosATexto', () => {
  it('vuelve al formato editable', () => {
    expect(centavosATexto(150000)).toBe('1500')
    expect(centavosATexto(150050)).toBe('1500,50')
    expect(centavosATexto(null)).toBe('')
  })

  it('ida y vuelta da lo mismo', () => {
    for (const centavos of [0, 1, 99, 150050, 123456789]) {
      expect(parsearPesos(centavosATexto(centavos))).toBe(centavos)
    }
  })
})

describe('formatearPesosCorto', () => {
  it('saca los centavos solo cuando son cero', () => {
    expect(formatearPesosCorto(250000)).toBe('$\u00a02.500')
    expect(formatearPesosCorto(150050)).toBe('$\u00a01.500,50')
  })
})

describe('conMiles y sinMiles', () => {
  it('muestra los miles sin tocar lo que no es un número entero o con coma', () => {
    expect(conMiles('72475')).toBe('72.475')
    expect(conMiles('1500000,5')).toBe('1.500.000,5')
    expect(conMiles('999')).toBe('999')
    expect(conMiles('1500.5')).toBe('1500.5')
    expect(conMiles('')).toBe('')
  })

  it('al seguir escribiendo saca los puntos que se agregaron', () => {
    expect(sinMiles('72475', '72.4751')).toBe('724751')
    expect(sinMiles('72475', '72.47')).toBe('7247')
    expect(sinMiles('150', '150.')).toBe('150.')
  })
})
