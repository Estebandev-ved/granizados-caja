import { beforeEach, describe, expect, it } from 'vitest'
import { sesion } from './api'

// Un JWT con el cuerpo que se quiera: la app no verifica la firma (eso lo hace el servidor).
const jwt = (cuerpo: object) => 'x.' + btoa(JSON.stringify(cuerpo)).replace(/=+$/, '') + '.y'

describe('nombre del negocio según el token', () => {
  beforeEach(() => localStorage.clear())

  it('con el token de Antigravity es el nombre de la cuenta', () => {
    sesion.guardar(jwt({ iss: 'antigravity', negocio_id: 7, nombre: '  Café Luna ' }))
    expect(sesion.nombreNegocio).toBe('Café Luna')
  })

  it('con PIN o Face ID el nombre es de una persona, no del negocio', () => {
    sesion.guardar(jwt({ iss: 'granizados-pos', negocio_id: 1, rol: 'vendedor', nombre: 'Juan' }))
    expect(sesion.nombreNegocio).toBe('')
  })

  it('sin sesión no hay nombre', () => {
    expect(sesion.nombreNegocio).toBe('')
  })
})
