import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it } from 'vitest'
import { ApiError, esPlanVencido, sesion } from '../api'
import { AvisoSuscripcion } from './AvisoSuscripcion'

// Un JWT con el cuerpo que se quiera: la app no verifica la firma (eso lo hace el servidor).
const jwt = (cuerpo: object) => 'x.' + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(cuerpo)))).replace(/=+$/, '') + '.y'
const PANEL = 'https://panel.example.com/suscripcion?pagar=1&desde=caja'
const enDias = (n: number) => new Date(Date.now() + n * 24 * 60 * 60 * 1000).toISOString()
const dibujar = () => renderToStaticMarkup(<AvisoSuscripcion />)

describe('aviso de suscripción en la caja', () => {
  beforeEach(() => localStorage.clear())

  it('con la prueba recién empezada no se ve nada', () => {
    sesion.guardar(jwt({ iss: 'antigravity', negocio_id: 7, estado: 'trial', vigente_hasta: enDias(6), renovar: PANEL }))
    expect(dibujar()).toBe('')
  })

  it('con PIN o Face ID (sin pasar por Antigravity) no se ve nada', () => {
    sesion.guardar(jwt({ iss: 'granizados-pos', negocio_id: 1, rol: 'vendedor' }))
    expect(dibujar()).toBe('')
  })

  it('a dos días del fin de la prueba avisa y lleva al panel a pagar', () => {
    sesion.guardar(jwt({ iss: 'antigravity', negocio_id: 7, estado: 'trial', vigente_hasta: enDias(2), renovar: PANEL }))
    const html = dibujar()
    expect(html).toContain('Te quedan 2 días de prueba')
    expect(html).toContain(`href="${PANEL.replace(/&/g, '&amp;')}"`)
    expect(html).toContain('rel="noopener noreferrer"')
    expect(html).not.toContain('role="alert"')
  })

  it('a dos días de vencer un plan pagado a mano avisa y ofrece renovar', () => {
    sesion.guardar(jwt({ iss: 'antigravity', negocio_id: 7, estado: 'activo', vigente_hasta: enDias(2), renovar: PANEL, recordar_pago: true }))
    const html = dibujar()
    expect(html).toContain('Tu plan vence en 2 días')
    expect(html).toContain('>Renovar</a>')
    expect(html).toContain(`href="${PANEL.replace(/&/g, '&amp;')}"`)
    expect(html).not.toContain('prueba')
    expect(html).not.toContain('role="alert"')
  })

  it('un plan pagado con cobro automático no muestra nada antes de vencer', () => {
    sesion.guardar(jwt({ iss: 'antigravity', negocio_id: 7, estado: 'activo', vigente_hasta: enDias(2), renovar: PANEL }))
    expect(dibujar()).toBe('')
  })

  it('con la prueba terminada dice que se acabó, tranquiliza sobre los datos y ofrece pagar y volver a entrar', () => {
    sesion.guardar(jwt({ iss: 'antigravity', negocio_id: 7, estado: 'vencido', vigente_hasta: null, renovar: PANEL, prueba: true }))
    const html = dibujar()
    expect(html).toContain('Se acabó tu prueba gratis')
    expect(html).toContain('están a salvo')
    expect(html).toContain('Pagar mi plan')
    expect(html).toContain('Ya pagué, entrar de nuevo')
    expect(html).toContain('role="alert"')
  })

  it('un token «trial» de hace días, con la fecha ya pasada, también muestra el aviso de vencida', () => {
    sesion.guardar(jwt({ iss: 'antigravity', negocio_id: 7, estado: 'trial', vigente_hasta: enDias(-1), renovar: PANEL }))
    expect(dibujar()).toContain('Se acabó tu prueba gratis')
  })

  it('un mes pagado que terminó dice «Tu plan venció»', () => {
    sesion.guardar(jwt({ iss: 'antigravity', negocio_id: 7, estado: 'activo', vigente_hasta: enDias(-1), renovar: PANEL }))
    expect(dibujar()).toContain('Tu plan venció')
  })

  it('quien ya pagaba y entra vencido lee «Tu plan venció», no le hablan de prueba', () => {
    sesion.guardar(jwt({ iss: 'antigravity', negocio_id: 7, estado: 'vencido', vigente_hasta: null, renovar: PANEL }))
    const html = dibujar()
    expect(html).toContain('Tu plan venció')
    expect(html).not.toContain('prueba')
  })

  it('al trabajador que no puede subir ventas le dice que avise al dueño, sin botón de pago', () => {
    sesion.guardar(jwt({ iss: 'granizados-pos', negocio_id: 1, rol: 'vendedor' }))
    const html = renderToStaticMarkup(<AvisoSuscripcion equipoBloqueado />)
    expect(html).toContain('El plan del negocio venció')
    expect(html).toContain('Avísale al dueño')
    expect(html).toContain('queda pendiente en este celular')
    expect(html).toContain('role="alert"')
    expect(html).not.toContain('Pagar')
    expect(html).not.toContain('prueba')
  })

  it('solo el 402 significa que venció el plan', () => {
    expect(esPlanVencido(new ApiError(402, 'venció'))).toBe(true)
    expect(esPlanVencido(new ApiError(403, 'no puede'))).toBe(false)
    expect(esPlanVencido(new TypeError('sin señal'))).toBe(false)
  })

  it('con un token de antes (sin enlace de pago) dice dónde pagar, sin botón', () => {
    sesion.guardar(jwt({ iss: 'antigravity', negocio_id: 7, estado: 'vencido', vigente_hasta: null }))
    const html = dibujar()
    expect(html).toContain('entra a tu panel de Antigravity')
    expect(html).not.toContain('Pagar mi plan')
  })

  it('un enlace que no es https no se ofrece', () => {
    sesion.guardar(jwt({ iss: 'antigravity', negocio_id: 7, estado: 'vencido', vigente_hasta: null, renovar: 'http://malo.example.com/' }))
    expect(dibujar()).not.toContain('Pagar mi plan')
  })
})
