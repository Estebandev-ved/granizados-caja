import { beforeEach, describe, expect, it } from 'vitest'
import { marcarNombreNetoVisto, nombreNetoVisto } from './nombreNeto'

describe('aviso del nombre Neto+', () => {
  beforeEach(() => localStorage.clear())

  it('al principio no está visto y, una vez marcado, no vuelve a salir', () => {
    expect(nombreNetoVisto()).toBe(false)
    marcarNombreNetoVisto()
    expect(nombreNetoVisto()).toBe(true)
  })
})
