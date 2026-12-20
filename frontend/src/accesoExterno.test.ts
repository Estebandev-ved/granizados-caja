import { describe, expect, it } from 'vitest'
import { enlaceDeAcceso, enlaceDeTrabajadores, leerInvitacionDelHash, leerNegocioDelHash, leerTokenDelHash } from './accesoExterno'

const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJuZWdvY2lvX2lkIjo0Mn0.firma_de-prueba'

describe('leerTokenDelHash', () => {
  it('saca el token del fragmento', () => {
    expect(leerTokenDelHash('#token=' + JWT)).toBe(JWT)
  })

  it('funciona aunque haya más parámetros', () => {
    expect(leerTokenDelHash('#a=1&token=' + JWT + '&b=2')).toBe(JWT)
  })

  it('ignora lo que no parece un JWT', () => {
    expect(leerTokenDelHash('')).toBeNull()
    expect(leerTokenDelHash('#token=')).toBeNull()
    expect(leerTokenDelHash('#token=solo-una-parte')).toBeNull()
    expect(leerTokenDelHash('#token=<script>alert(1)</script>.a.b')).toBeNull()
    expect(leerTokenDelHash('#otro=' + JWT)).toBeNull()
  })
})

describe('enlace de los trabajadores', () => {
  it('trae el código del negocio en la dirección', () => {
    expect(enlaceDeTrabajadores('https://caja.test', 7)).toBe('https://caja.test/#negocio=7')
    expect(leerNegocioDelHash('#negocio=7')).toBe(7)
    expect(leerNegocioDelHash('#a=1&negocio=12&b=2')).toBe(12)
  })

  it('ignora lo que no es un número de negocio', () => {
    expect(leerNegocioDelHash('')).toBeNull()
    expect(leerNegocioDelHash('#negocio=')).toBeNull()
    expect(leerNegocioDelHash('#negocio=0')).toBeNull()
    expect(leerNegocioDelHash('#negocio=abc')).toBeNull()
    expect(leerNegocioDelHash('#negocio=1<script>')).toBeNull()
  })
})

describe('enlace personal del trabajador', () => {
  const CODIGO = '2.7.1800000000.0a1b2c3d4e5f.AbCdEfGhIjKlMnOpQrStUvWxYz_-0123456789abcdefg'

  it('lee el código firmado de la dirección', () => {
    expect(enlaceDeAcceso('https://caja.test', CODIGO)).toBe('https://caja.test/#acceso=' + CODIGO)
    expect(leerInvitacionDelHash('#acceso=' + CODIGO)).toBe(CODIGO)
    expect(leerInvitacionDelHash('#a=1&acceso=' + CODIGO + '&b=2')).toBe(CODIGO)
  })

  it('ignora lo que no parece un código', () => {
    expect(leerInvitacionDelHash('')).toBeNull()
    expect(leerInvitacionDelHash('#acceso=')).toBeNull()
    expect(leerInvitacionDelHash('#acceso=1.2.3')).toBeNull()
    expect(leerInvitacionDelHash('#acceso=<script>.2.3.0a1b2c.AbCdEfGhIjKlMnOpQrSt')).toBeNull()
    expect(leerInvitacionDelHash('#token=' + CODIGO)).toBeNull()
  })
})
