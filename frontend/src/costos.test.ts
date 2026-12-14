import { describe, expect, it } from 'vitest'
import { costoMateriales, leerRecordado, parteDeFijos, sacarCuentas, SIN_DATOS, valorTiempo } from './costos'

const negocio = { ...SIN_DATOS, ganarMes: 1_732_000, horasSemana: 40, arriendo: 300_000, servicios: 100_000, ventasMes: 100 }

describe('sacar costos', () => {
  it('reparte cada material entre las veces que alcanza', () => {
    expect(costoMateriales([
      { nombre: 'Esmalte', precio: 18_000, rinde: 30 },
      { nombre: 'Lima', precio: 2_000, rinde: 4 },
      { nombre: 'sin llenar', precio: 5_000, rinde: 0 },
    ])).toBe(1_100)
  })

  it('calcula el tiempo y la parte de los gastos del mes', () => {
    expect(valorTiempo(negocio, 60)).toBe(10_000)
    expect(parteDeFijos(negocio)).toBe(4_000)
    expect(valorTiempo(SIN_DATOS, 60)).toBe(0)
    expect(parteDeFijos(SIN_DATOS)).toBe(0)
  })

  it('cuando lo hace el dueño, sugiere un precio que paga materiales, tiempo y gastos', () => {
    const c = sacarCuentas(1_000, 60, 20_000, negocio)
    expect(c.sugerido).toBe(18_000)
    expect(c.queda).toBe(15_000)
    expect(c.porHora).toBe(15_000)
    expect(c.veredicto).toBe('bien')
  })

  it('avisa cuando queda menos de lo que quiere ganar o cuando pierde', () => {
    expect(sacarCuentas(1_000, 60, 12_000, negocio).veredicto).toBe('poco')
    expect(sacarCuentas(1_000, 60, 5_000, negocio).veredicto).toBe('pierde')
  })

  it('con porcentaje para quien lo hace, el tiempo no se suma y la comisión sí', () => {
    const c = sacarCuentas(1_000, 60, 20_000, negocio, 50)
    expect(c.tiempo).toBe(0)
    expect(c.comision).toBe(10_000)
    expect(c.queda).toBe(5_000)
    expect(c.sugerido).toBe(17_000)
    expect(sacarCuentas(1_000, 60, 20_000, negocio, 85).sugerido).toBeNull()
  })

  it('no se cae con algo guardado dañado', () => {
    expect(leerRecordado('{mal').productos).toEqual({})
    expect(leerRecordado('{"negocio":{"arriendo":5}}').negocio).toEqual({ ...SIN_DATOS, arriendo: 5 })
  })
})
