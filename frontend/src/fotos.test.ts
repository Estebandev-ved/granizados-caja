import { describe, expect, it } from 'vitest'
import { recorte } from './fotos'

describe('recorte de la foto de un producto', () => {
  it('toma el cuadrado del centro, sea la foto ancha o alta', () => {
    expect(recorte(400, 300)).toEqual({ x: 50, y: 0, lado: 300 })
    expect(recorte(300, 500)).toEqual({ x: 0, y: 100, lado: 300 })
    expect(recorte(200, 200)).toEqual({ x: 0, y: 0, lado: 200 })
  })
})
