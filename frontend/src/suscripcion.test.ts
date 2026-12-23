import { beforeEach, describe, expect, it } from 'vitest'
import { sesion } from './api'
import { enlaceSeguro, fasePlan, textoPorVencer } from './suscripcion'

const AHORA = new Date('2026-12-15T15:00:00.000Z')
const enDias = (n: number) => new Date(AHORA.getTime() + n * 24 * 60 * 60 * 1000).toISOString()
const PANEL = 'https://panel.example.com/suscripcion?pagar=1&desde=caja'

describe('en qué punto está el plan', () => {
  it('sin datos (PIN, Face ID, trabajador) no hay aviso', () => {
    expect(fasePlan(null, AHORA)).toEqual({ fase: 'normal' })
    expect(fasePlan({ estado: null, vigenteHasta: null, renovar: null }, AHORA)).toEqual({ fase: 'normal' })
  })

  it('al inicio de la prueba no molesta', () => {
    expect(fasePlan({ estado: 'trial', vigenteHasta: enDias(6), renovar: PANEL }, AHORA)).toEqual({ fase: 'normal' })
  })

  it('a 3 días del fin de la prueba avisa cuántos quedan y a dónde pagar', () => {
    expect(fasePlan({ estado: 'trial', vigenteHasta: enDias(3), renovar: PANEL }, AHORA))
      .toEqual({ fase: 'por-vencer', dias: 3, prueba: true, renovar: PANEL })
    expect(fasePlan({ estado: 'trial', vigenteHasta: enDias(0.4), renovar: PANEL }, AHORA))
      .toEqual({ fase: 'por-vencer', dias: 1, prueba: true, renovar: PANEL })
  })

  it('con el plan pagado que se renueva a mano avisa desde 3 días antes', () => {
    const pagado = (dias: number) => fasePlan({ estado: 'activo', vigenteHasta: enDias(dias), renovar: PANEL, recordarPago: true }, AHORA)
    expect(pagado(3)).toEqual({ fase: 'por-vencer', dias: 3, prueba: false, renovar: PANEL })
    expect(pagado(0.4)).toEqual({ fase: 'por-vencer', dias: 1, prueba: false, renovar: PANEL })
    expect(pagado(3.1)).toEqual({ fase: 'normal' })
    expect(pagado(20)).toEqual({ fase: 'normal' })
    expect(fasePlan({ estado: 'activo', vigenteHasta: null, renovar: PANEL, recordarPago: true }, AHORA)).toEqual({ fase: 'normal' })
  })

  it('con cobro automático (Antigravity no pone la marca) no le pide pagar antes', () => {
    expect(fasePlan({ estado: 'activo', vigenteHasta: enDias(2), renovar: PANEL }, AHORA)).toEqual({ fase: 'normal' })
    expect(fasePlan({ estado: 'activo', vigenteHasta: enDias(2), renovar: PANEL, recordarPago: false }, AHORA)).toEqual({ fase: 'normal' })
  })

  it('con el estado vencido pide pagar', () => {
    expect(fasePlan({ estado: 'vencido', vigenteHasta: null, renovar: PANEL }, AHORA)).toEqual({ fase: 'vencida', prueba: false, renovar: PANEL })
  })

  it('vencida, solo es «prueba» si nunca pagó', () => {
    expect(fasePlan({ estado: 'vencido', vigenteHasta: null, renovar: PANEL, prueba: true }, AHORA))
      .toEqual({ fase: 'vencida', prueba: true, renovar: PANEL })
  })

  it('si la fecha ya pasó está vencida aunque el token (de hace días) diga trial o activo', () => {
    expect(fasePlan({ estado: 'trial', vigenteHasta: enDias(-1), renovar: PANEL }, AHORA)).toEqual({ fase: 'vencida', prueba: true, renovar: PANEL })
    expect(fasePlan({ estado: 'activo', vigenteHasta: enDias(-0.01), renovar: PANEL }, AHORA)).toEqual({ fase: 'vencida', prueba: false, renovar: PANEL })
  })

  it('una fecha ilegible no inventa un vencimiento', () => {
    expect(fasePlan({ estado: 'trial', vigenteHasta: 'mañana', renovar: PANEL }, AHORA)).toEqual({ fase: 'normal' })
  })

  it('sin enlace de pago (token de antes) igual avisa, pero sin botón de pago', () => {
    expect(fasePlan({ estado: 'vencido', vigenteHasta: null, renovar: null }, AHORA)).toEqual({ fase: 'vencida', prueba: false, renovar: null })
  })
})

describe('enlace de pago', () => {
  it('solo https, o localhost en desarrollo', () => {
    expect(enlaceSeguro(PANEL)).toBe(PANEL)
    expect(enlaceSeguro('http://localhost:5173/suscripcion')).toBe('http://localhost:5173/suscripcion')
    expect(enlaceSeguro('http://panel.example.com/suscripcion')).toBeNull()
    expect(enlaceSeguro('javascript:alert(1)')).toBeNull()
    expect(enlaceSeguro('no es un enlace')).toBeNull()
    expect(enlaceSeguro(null)).toBeNull()
  })
})

describe('textos', () => {
  it('dicen los días que quedan', () => {
    expect(textoPorVencer({ fase: 'por-vencer', dias: 2, prueba: true, renovar: null }).titulo).toBe('Te quedan 2 días de prueba')
    expect(textoPorVencer({ fase: 'por-vencer', dias: 1, prueba: true, renovar: null }).titulo).toMatch(/hoy o mañana/)
    expect(textoPorVencer({ fase: 'por-vencer', dias: 2, prueba: false, renovar: null }).titulo).toBe('Tu plan vence en 2 días')
    expect(textoPorVencer({ fase: 'por-vencer', dias: 1, prueba: false, renovar: null }).titulo).toBe('Tu plan vence hoy o mañana')
  })
})

describe('datos del plan según el token', () => {
  // Como los de verdad: el JSON va en UTF-8 antes de pasarlo a base64
  const jwt = (cuerpo: object) => 'x.' + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(cuerpo)))).replace(/=+$/, '') + '.y'
  beforeEach(() => localStorage.clear())

  it('con la cuenta de Antigravity trae estado, fecha y enlace de pago', () => {
    sesion.guardar(jwt({ iss: 'antigravity', negocio_id: 7, estado: 'trial', vigente_hasta: enDias(2), renovar: PANEL }))
    expect(sesion.plan).toEqual({ estado: 'trial', vigenteHasta: enDias(2), renovar: PANEL, recordarPago: false, prueba: false })
  })

  it('trae la marca de recordar el pago cuando Antigravity la pone', () => {
    sesion.guardar(jwt({ iss: 'antigravity', negocio_id: 7, estado: 'activo', vigente_hasta: enDias(2), renovar: PANEL, recordar_pago: true }))
    expect(sesion.plan?.recordarPago).toBe(true)
  })

  it('con PIN o Face ID no hay plan que avisar', () => {
    sesion.guardar(jwt({ iss: 'granizados-pos', negocio_id: 1, rol: 'vendedor' }))
    expect(sesion.plan).toBeNull()
  })

  it('sin sesión tampoco', () => {
    expect(sesion.plan).toBeNull()
  })
})
