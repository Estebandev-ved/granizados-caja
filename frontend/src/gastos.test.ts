import { describe, expect, it } from 'vitest'
import { agregarReciente, lugarDe, montosDe, ordenarPorUso, type GastoReciente } from './gastos'

const g = (categoria: string, monto: number, lugar: GastoReciente['lugar'] = 'CAJA', concepto = ''): GastoReciente => ({ categoria, monto, lugar, concepto })

describe('gastos recientes', () => {
  it('el nuevo va primero y uno igual no se repite', () => {
    const lista = agregarReciente(agregarReciente([], g('HIELO', 12000)), g('ARRIENDO', 500000))
    expect(agregarReciente(lista, g('HIELO', 12000)).map(x => x.categoria)).toEqual(['HIELO', 'ARRIENDO'])
    expect(agregarReciente(lista, g('HIELO', 15000)).map(x => x.monto)).toEqual([15000, 500000, 12000])
  })

  it('guarda máximo 12', () => {
    let lista: GastoReciente[] = []
    for (let i = 1; i <= 20; i++) lista = agregarReciente(lista, g('HIELO', i * 1000))
    expect(lista).toHaveLength(12)
    expect(lista[0].monto).toBe(20000)
  })

  it('sugiere montos y lugar de esa categoría', () => {
    const lista = [g('HIELO', 15000, 'NEQUI'), g('ARRIENDO', 500000, 'CASA'), g('HIELO', 12000, 'CAJA'), g('HIELO', 15000, 'CAJA', 'bolsas')]
    expect(montosDe(lista, 'HIELO')).toEqual([15000, 12000])
    expect(montosDe(lista, 'HIELO', 1)).toEqual([15000])
    expect(lugarDe(lista, 'HIELO')).toBe('NEQUI')
    expect(lugarDe(lista, 'ARRIENDO')).toBe('CASA')
    expect(lugarDe(lista, 'GAS')).toBeNull()
  })

  it('pone primero las categorías que ya usó', () => {
    const cats = [{ valor: 'HIELO' }, { valor: 'TRANSPORTE' }, { valor: 'ARRIENDO' }, { valor: 'OTRO' }]
    const lista = [g('ARRIENDO', 1), g('OTRO', 2), g('ARRIENDO', 3), g('PROPIA', 4)]
    expect(ordenarPorUso(cats, lista).map(c => c.valor)).toEqual(['ARRIENDO', 'OTRO', 'HIELO', 'TRANSPORTE'])
    expect(ordenarPorUso(cats, []).map(c => c.valor)).toEqual(['HIELO', 'TRANSPORTE', 'ARRIENDO', 'OTRO'])
  })
})
