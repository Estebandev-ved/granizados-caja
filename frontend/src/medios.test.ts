import { describe, expect, it } from 'vitest'
import { MAX_MEDIOS, alternarMedio, infoMedio, limpiarMedios } from './medios'

describe('medios de pago', () => {
  it('limpia: sin repetidos, sin Nequi ni efectivo, con tope', () => {
    expect(limpiarMedios(['  daviplata ', 'Daviplata', 'Nequi', 'efectivo', '', 7, 'Mi banco'])).toEqual(['Daviplata', 'Mi banco'])
    expect(limpiarMedios('x')).toEqual([])
    expect(limpiarMedios(Array.from({ length: 12 }, (_, i) => 'Banco ' + i))).toHaveLength(MAX_MEDIOS)
    expect(limpiarMedios(['x'.repeat(40)])[0]).toHaveLength(20)
  })

  it('prende y apaga sin importar mayúsculas', () => {
    expect(alternarMedio([], 'Tarjeta')).toEqual(['Tarjeta'])
    expect(alternarMedio(['Tarjeta', 'Nu'], 'tarjeta')).toEqual(['Nu'])
  })

  it('un medio propio sale con su inicial y siempre el mismo color', () => {
    const a = infoMedio('Mi banco')
    expect(a.sigla).toBe('M')
    expect(infoMedio('mi banco').color).toBe(a.color)
    expect(infoMedio('DAVIPLATA').nombre).toBe('Daviplata')
  })
})
