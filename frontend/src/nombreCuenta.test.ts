import { beforeEach, describe, expect, it } from 'vitest'
import { sesion } from './api'

// Un JWT con el cuerpo que se quiera: la app no verifica la firma (eso lo hace el servidor).
// Como los de verdad: el JSON va en UTF-8 antes de pasarlo a base64
const jwt = (cuerpo: object) => 'x.' + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(cuerpo)))).replace(/=+$/, '') + '.y'

describe('nombre del negocio según el token', () => {
  beforeEach(() => localStorage.clear())

  it('con el token de Antigravity es el nombre de la cuenta', () => {
    sesion.guardar(jwt({ iss: 'antigravity', negocio_id: 7, nombre: '  Café Luna ' }))
    expect(sesion.nombreNegocio).toBe('Café Luna')
  })

  it('el apóstrofo y las tildes no se dañan', () => {
    sesion.guardar(jwt({ iss: 'antigravity', negocio_id: 7, nombre: 'Ana’s Tejidos' }))
    expect(sesion.nombreNegocio).toBe('Ana’s Tejidos')
  })

  it('con PIN o Face ID el nombre es de una persona, no del negocio', () => {
    sesion.guardar(jwt({ iss: 'granizados-pos', negocio_id: 1, rol: 'vendedor', nombre: 'Juan' }))
    expect(sesion.nombreNegocio).toBe('')
  })

  it('sin sesión no hay nombre', () => {
    expect(sesion.nombreNegocio).toBe('')
  })
})
