import { describe, expect, it } from 'vitest'
import { MAX_MESAS, MAX_NOMBRE_MESA, lecturaDeMesas, limpiarMesas, mesasConDatos, mesasPorDefecto, siguienteMesa, sinCuenta, sumarACuenta, totalDeCuenta, unidadesDeCuenta } from './mesas'
import { leerPerfil, textoPerfil, usaMesas } from './perfil'
import type { DatosMesa, Producto, ResumenMesas } from './tipos'

const mesa = (nombre: string, total: number, cuentas: number, extra: Partial<DatosMesa> = {}): DatosMesa =>
  ({ nombre, total, ganancia: total, cuentas, unidades: cuentas * 2, ticket: cuentas ? Math.floor(total / cuentas) : 0, porcentaje: 0, platos: [], ...extra })

const resumen = (mesas: DatosMesa[], extra: Partial<ResumenMesas> = {}): ResumenMesas => ({
  desde: '2026-12-20', hasta: '2026-12-20', total: mesas.reduce((a, m) => a + m.total, 0), ganancia: 0, cuentas: 0, unidades: 0, ticket: 0,
  mejor: null, menor: null, mesas, masPedidos: [], sinMesa: null, ...extra,
})

describe('mesas', () => {
  it('crea Mesa 1… con un tope', () => {
    expect(mesasPorDefecto(3)).toEqual(['Mesa 1', 'Mesa 2', 'Mesa 3'])
    expect(mesasPorDefecto(0)).toEqual(['Mesa 1'])
    expect(mesasPorDefecto(500)).toHaveLength(MAX_MESAS)
  })

  it('limpia nombres: sin vacíos, sin repetir, sin espacios de más y con tope de largo', () => {
    expect(limpiarMesas(['  Mesa   1 ', 'mesa 1', '', 4, 'Barra'])).toEqual(['Mesa 1', 'Barra'])
    expect(limpiarMesas('x')).toEqual([])
    expect(limpiarMesas(['x'.repeat(40)])[0]).toHaveLength(MAX_NOMBRE_MESA)
    expect(limpiarMesas(Array.from({ length: 60 }, (_, i) => 'M' + i))).toHaveLength(MAX_MESAS)
  })

  it('sugiere la mesa que sigue sin chocar con otra', () => {
    expect(siguienteMesa(['Mesa 1', 'Mesa 2'])).toBe('Mesa 3')
    expect(siguienteMesa(['Mesa 2', 'Barra'])).toBe('Mesa 3')
    expect(siguienteMesa(['Barra', 'mesa 2'])).toBe('Mesa 3')
  })

  it('arma la cuenta de cada mesa y la cierra', () => {
    let c = sumarACuenta({}, 'Mesa 1', 5, 1)
    c = sumarACuenta(c, 'Mesa 1', 5, 1)
    c = sumarACuenta(c, 'Mesa 1', 7, 1)
    c = sumarACuenta(c, 'Mesa 2', 5, 1)
    expect(c['Mesa 1']).toEqual({ 5: 2, 7: 1 })
    expect(unidadesDeCuenta(c['Mesa 1'])).toBe(3)
    // quitar el último de un producto lo saca; una cuenta vacía desaparece
    c = sumarACuenta(c, 'Mesa 2', 5, -1)
    expect(c['Mesa 2']).toBeUndefined()
    expect(sinCuenta(c, 'Mesa 1')).toEqual({})
    // no baja de cero ni pasa de 99
    expect(sumarACuenta({}, 'Mesa 1', 5, -3)).toEqual({})
    expect(sumarACuenta({ 'Mesa 1': { 5: 99 } }, 'Mesa 1', 5, 1)['Mesa 1'][5]).toBe(99)
  })

  it('dice cuánto lleva una mesa a precio de lista', () => {
    const productos = [{ id: 5, precio: 6000 }, { id: 7, precio: 10000 }] as Producto[]
    expect(totalDeCuenta({ 5: 2, 7: 1 }, productos)).toBe(22000)
    expect(totalDeCuenta(undefined, productos)).toBe(0)
  })

  it('muestra también las mesas que no vendieron y las que ya no están en el perfil', () => {
    const r = resumen([mesa('Mesa 2', 30000, 3), mesa('Vieja', 5000, 1)])
    const todas = mesasConDatos(r, ['Mesa 1', 'mesa 2'])
    expect(todas.map(m => m.nombre)).toEqual(['Mesa 2', 'Vieja', 'Mesa 1'])
    expect(todas[2].total).toBe(0)
  })

  it('lee qué mesa deja más y dónde cada cuenta vale más', () => {
    const r = resumen([mesa('Mesa 1', 90000, 9, { porcentaje: 70 }), mesa('Mesa 2', 40000, 3, { porcentaje: 30, ticket: 13300 })],
      { mejor: 'Mesa 1', menor: 'Mesa 2', masPedidos: [{ nombre: 'Michelada', unidades: 12, total: 60000 }] })
    r.mesas[1].ticket = 20000
    const frases = lecturaDeMesas(r)
    expect(frases[0]).toContain('Mesa 1 es la que más deja')
    expect(frases.some(f => f.includes('Mesa 1 atiende más cuentas') && f.includes('Mesa 2'))).toBe(true)
    expect(frases.at(-1)).toContain('Michelada')
    expect(lecturaDeMesas(resumen([]))).toEqual([])
  })

  it('el perfil guarda las mesas y sin ellas no usa mesas', () => {
    const p = leerPerfil(textoPerfil({ nombre: 'Café', rubro: 'cafe', equipo: false, fiados: false, mesas: ['Mesa 1', ' Terraza ', 'mesa 1'] }))
    expect(p.mesas).toEqual(['Mesa 1', 'Terraza'])
    expect(usaMesas(p)).toBe(true)
    const sin = leerPerfil(textoPerfil({ nombre: 'Café', rubro: 'cafe', equipo: false, fiados: false }))
    expect(sin.mesas).toBeUndefined()
    expect(usaMesas(sin)).toBe(false)
    expect(usaMesas(leerPerfil(null))).toBe(false)
  })
})
