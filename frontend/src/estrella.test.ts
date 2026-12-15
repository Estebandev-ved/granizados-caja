import { describe, expect, it } from 'vitest'
import { estrellaDe } from './estrella'

describe('producto estrella', () => {
  it('pone primero el más vendido y avisa si otro deja más plata', () => {
    const r = estrellaDe([
      { sabor: 'Latte', unidades: 4, ingresos: 28000, ganancia: 19200 },
      { sabor: 'Tinto', unidades: 9, ingresos: 22500, ganancia: 18000 },
      { sabor: 'Limonada', unidades: 0 },
    ])
    expect(r.lista.map(v => v.sabor)).toEqual(['Tinto', 'Latte'])
    expect(r.unidades).toBe(13)
    expect(r.masDeja?.sabor).toBe('Latte')
  })

  it('con solo cantidades (hoy) no inventa cuál deja más', () => {
    expect(estrellaDe([{ sabor: 'Tinto', unidades: 2 }, { sabor: 'Latte', unidades: 1 }]).masDeja).toBeNull()
    expect(estrellaDe([]).lista).toEqual([])
  })
})
