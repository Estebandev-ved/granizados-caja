import { describe, expect, it } from 'vitest'
import { PALETAS, FONDOS, contrasteConBlanco, fondoValido, marcaValida } from './paleta'

describe('paleta propia', () => {
  it('el color principal tiene que dejar leer el texto blanco', () => {
    expect(marcaValida('#41140E')).toBe('#41140e')
    expect(marcaValida('#e53935')).toBe('#e53935')
    expect(marcaValida('#ffe8a6')).toBeUndefined() // mantequilla: muy claro para botones
    expect(marcaValida('rojo')).toBeUndefined()
    expect(marcaValida('#41140')).toBeUndefined()
    expect(marcaValida(undefined)).toBeUndefined()
  })

  it('el fondo tiene que ser claro', () => {
    expect(fondoValido('#F2EEE2')).toBe('#f2eee2')
    expect(fondoValido('#41140e')).toBeUndefined()
    expect(fondoValido('#0a0a0a')).toBeUndefined()
  })

  it('las paletas y fondos listos son válidos', () => {
    for (const p of PALETAS) { expect(marcaValida(p.marca)).toBe(p.marca); expect(fondoValido(p.fondo)).toBe(p.fondo) }
    for (const f of FONDOS) expect(fondoValido(f.hex)).toBe(f.hex)
    expect(contrasteConBlanco('#000000')).toBeGreaterThan(20)
  })
})
