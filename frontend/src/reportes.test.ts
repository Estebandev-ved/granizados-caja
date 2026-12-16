import { describe, expect, it } from 'vitest'
import { CATEGORIAS_GASTO, categoriaEscrita, categoriasParaElegir, restarDias, rangoDe, textoDiaPico, textoHoraPico } from './reportes'

const HOY = '2026-09-25'
const PERSONAL = { desde: '2026-03-01', hasta: '2026-03-15' }

describe('restarDias', () => {
  it('cruza el mes y el año', () => {
    expect(restarDias('2026-09-25', 6)).toBe('2026-09-19')
    expect(restarDias('2026-03-02', 2)).toBe('2026-02-28')
    expect(restarDias('2026-01-02', 2)).toBe('2025-12-31')
  })

  it('cero días es el mismo día', () => {
    expect(restarDias(HOY, 0)).toBe(HOY)
  })
})

describe('rangoDe', () => {
  it('hoy es un solo día', () => {
    expect(rangoDe('hoy', HOY, PERSONAL)).toEqual({ desde: '2026-09-25', hasta: '2026-09-25' })
  })

  it('la semana son los últimos 7 días incluyendo hoy', () => {
    expect(rangoDe('semana', HOY, PERSONAL)).toEqual({ desde: '2026-09-19', hasta: HOY })
  })

  it('el mes empieza el día 1 y no se pasa del día de hoy', () => {
    expect(rangoDe('mes', HOY, PERSONAL)).toEqual({ desde: '2026-09-01', hasta: HOY })
  })

  it('el año empieza el 1 de enero', () => {
    expect(rangoDe('anio', HOY, PERSONAL)).toEqual({ desde: '2026-01-01', hasta: HOY })
  })

  it('cuando eliges las fechas se respetan tal cual', () => {
    expect(rangoDe('personalizado', HOY, PERSONAL)).toEqual(PERSONAL)
  })

  it('el mes cruza diciembre sin romperse', () => {
    expect(rangoDe('mes', '2026-01-09', PERSONAL)).toEqual({ desde: '2026-01-01', hasta: '2026-01-09' })
  })
})

describe('categorias de gasto', () => {
  it('ofrece las de la app y mete las propias antes de Otro, sin repetir', () => {
    const lista = categoriasParaElegir(['HIELO', 'Gasolina', 'arriendo', ' gasolina ', 'Aseo'])
    const textos = lista.map(c => c.texto)
    expect(textos[0]).toBe('Hielo')
    expect(textos[textos.length - 1]).toBe('Otro')
    expect(textos.filter(t => t.toLowerCase() === 'gasolina')).toHaveLength(1)
    expect(textos.filter(t => t.toLowerCase() === 'arriendo')).toEqual(['Arriendo'])
    expect(textos.slice(-3)).toEqual(['Aseo', 'Gasolina', 'Otro'])
  })

  it('sin categorias propias quedan solo las de la app', () => {
    expect(categoriasParaElegir(null).map(c => c.valor)).toEqual(CATEGORIAS_GASTO.map(c => c.valor))
  })

  it('la compra de materiales solo se ofrece a quien no compra por pedido, y no se repite como propia', () => {
    const ofrecidas = categoriasParaElegir(['COMPRA_MATERIAL'], true).map(c => c.valor)
    expect(ofrecidas[0]).toBe('COMPRA_MATERIAL')
    expect(ofrecidas.filter(v => v === 'COMPRA_MATERIAL')).toHaveLength(1)
    expect(categoriasParaElegir(['COMPRA_MATERIAL']).map(c => c.valor)).not.toContain('COMPRA_MATERIAL')
  })

  it('una categoria escrita que ya existe se guarda con la de la app; una nueva, limpia y con tope', () => {
    expect(categoriaEscrita(' arriendo ')).toBe('ARRIENDO')
    expect(categoriaEscrita('  Gasolina   moto ')).toBe('Gasolina moto')
    expect(categoriaEscrita('x'.repeat(40))).toHaveLength(20)
    expect(categoriaEscrita('   ')).toBe('')
  })
})

describe('hora y día pico', () => {
  it('habla en horas de verdad y no en «hora 12»', () => {
    const horas = [{ clave: 9, nombre: '09', unidades: 2 }, { clave: 15, nombre: '15', unidades: 5 }]
    expect(textoHoraPico(horas)).toBe('Tu hora más movida: 3 p. m. (5 unidades).')
    expect(textoHoraPico([{ clave: 12, nombre: '12', unidades: 1 }])).toBe('Tu hora más movida: 12 del día (1 unidad).')
    expect(textoDiaPico([{ clave: 2, nombre: 'miércoles', unidades: 5 }])).toBe('El día que más vendes: miércoles (5 unidades).')
    expect(textoHoraPico([])).toBe('Sin ventas en el periodo.')
  })
})
