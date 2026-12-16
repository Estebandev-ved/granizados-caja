import { describe, expect, it } from 'vitest'
import { armarRecibo, limpiarRecibo, ventasDeLaCompra } from './recibo'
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
    const r = armarRecibo([venta], { ...PERFIL_ANTIGUO, nombre: 'Café X', recibo: { nit: '900', telefono: '300' } }, '2026-12-15', pesos)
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

  it('lo que se cobró junto sale en un solo recibo', () => {
    const uno: VentaReciente = { clientUid: 'aaaaaa', hora: '9:00 a. m.', sabor: 'Tinto', total: 4000, metodo: 'EFECTIVO', cantidad: 2, compra: 100 }
    const dos: VentaReciente = { clientUid: 'bbbbbb', hora: '9:00 a. m.', sabor: 'Pan', total: 3000, metodo: 'EFECTIVO', cantidad: 1, compra: 100 }
    const otra: VentaReciente = { ...uno, clientUid: 'cccccc', compra: 200 }
    // La lista del día viene de la más nueva a la más vieja
    const juntas = ventasDeLaCompra(uno, [otra, dos, uno])
    expect(juntas.map(v => v.sabor)).toEqual(['Tinto', 'Pan'])
    const r = armarRecibo(juntas, PERFIL_ANTIGUO, '2026-12-18', pesos)
    expect(r.total).toBe('$7.000')
    expect(r.pago).toBe('Efectivo')
    expect(r.lineas.map(l => l.texto)).toEqual(['2 × Tinto', '   ($2.000 c/u)', 'Pan'])
    expect(ventasDeLaCompra({ ...uno, compra: undefined }, [uno, dos])).toHaveLength(1)
  })
})
