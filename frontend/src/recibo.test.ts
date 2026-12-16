import { describe, expect, it } from 'vitest'
import { armarRecibo, limpiarRecibo } from './recibo'
import { PERFIL_ANTIGUO } from './perfil'
import type { VentaReciente } from './tipos'

const venta: VentaReciente = { clientUid: 'abcdef12-3456', hora: '3:45 p. m.', sabor: 'Margarita', total: 12000, metodo: 'NEQUI', cantidad: 2, medio: 'Daviplata' }
const pesos = (n: number) => '$' + n.toLocaleString('es-CO')

describe('recibo', () => {
  it('limpia los datos y recorta', () => {
    expect(limpiarRecibo({ nit: '  900.123 ', pie: 'x'.repeat(300), otro: 'no' })).toEqual({ nit: '900.123', pie: 'x'.repeat(100) })
    expect(limpiarRecibo({})).toBeUndefined()
    expect(limpiarRecibo('x')).toBeUndefined()
  })

  it('arma las líneas: cantidad, medio de pago y aviso de que no es factura', () => {
    const r = armarRecibo(venta, { ...PERFIL_ANTIGUO, nombre: 'Café X', recibo: { nit: '900', telefono: '300' } }, '2026-12-15', pesos)
    expect(r.negocio).toBe('Café X')
    expect(r.datos).toEqual(['NIT 900', 'Tel. 300'])
    expect(r.numero).toBe('ABCDEF')
    expect(r.fecha).toBe('15/12/2026 3:45 p. m.')
    expect(r.lineas[0]).toEqual({ texto: '2 × Margarita', valor: '$12.000' })
    expect(r.lineas[1].texto).toContain('$6.000 c/u')
    expect(r.pago).toBe('Daviplata')
    expect(r.aviso).toContain('No es factura electrónica')
    expect(r.pie).toBe('Gracias por tu compra')
  })
})
