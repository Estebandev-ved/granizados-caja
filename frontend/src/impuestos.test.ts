import { describe, expect, it } from 'vitest'
import { SIN_IMPUESTO, TOPE_PESOS, impuestoIncluido, leerImpuesto, sugerirImpuesto, tarifaDe } from './impuestos'
import { PERFIL_ANTIGUO, leerPerfil, textoPerfil } from './perfil'

describe('impuesto incluido en el precio', () => {
  it('saca la parte de impuesto del precio final (igual que el servidor)', () => {
    expect(impuestoIncluido(6000, 19)).toBe(958)
    expect(impuestoIncluido(6000, 8)).toBe(444)
    expect(impuestoIncluido(6000, 5)).toBe(286)
  })

  it('sin tarifa o sin valor no hay impuesto', () => {
    expect(impuestoIncluido(6000, 0)).toBe(0)
    expect(impuestoIncluido(0, 19)).toBe(0)
  })
})

describe('configuración de impuestos', () => {
  it('sin ajustes guardados no hay impuesto', () => {
    expect(leerImpuesto(undefined)).toEqual(SIN_IMPUESTO)
    expect(leerImpuesto([])).toEqual(SIN_IMPUESTO)
  })

  it('lee el tipo y la tarifa, y descarta lo raro', () => {
    expect(leerImpuesto([{ clave: 'IMPUESTO_TIPO', valor: 'CONSUMO' }, { clave: 'IMPUESTO_TARIFA', valor: '8' }])).toEqual({ tipo: 'CONSUMO', tarifa: 8 })
    expect(leerImpuesto([{ clave: 'IMPUESTO_TIPO', valor: 'INVENTADO' }, { clave: 'IMPUESTO_TARIFA', valor: '19' }])).toEqual(SIN_IMPUESTO)
    expect(leerImpuesto([{ clave: 'IMPUESTO_TIPO', valor: 'IVA' }, { clave: 'IMPUESTO_TARIFA', valor: '999' }]).tarifa).toBe(30)
  })

  it('un producto con su propia tarifa le gana a la general, pero sin impuestos en el negocio se ignora', () => {
    expect(tarifaDe({ tipo: 'IVA', tarifa: 19 }, { tarifaImpuesto: null })).toBe(19)
    expect(tarifaDe({ tipo: 'IVA', tarifa: 19 }, { tarifaImpuesto: 0 })).toBe(0)
    expect(tarifaDe({ tipo: 'IVA', tarifa: 19 }, { tarifaImpuesto: 5 })).toBe(5)
    expect(tarifaDe(SIN_IMPUESTO, { tarifaImpuesto: 19 })).toBe(0)
  })
})

describe('lo que se le sugiere al dueño', () => {
  it('cafeterías y comida: impuesto al consumo del 8 %', () => {
    expect(sugerirImpuesto('cafe')).toMatchObject({ tipo: 'CONSUMO', tarifa: 8 })
    expect(sugerirImpuesto('comida')).toMatchObject({ tipo: 'CONSUMO', tarifa: 8 })
  })

  it('otros productos: IVA del 19 %', () => {
    expect(sugerirImpuesto('otro')).toMatchObject({ tipo: 'IVA', tarifa: 19 })
  })

  it('granizados (pueden llevar licor): no se adivina, se manda al contador', () => {
    const s = sugerirImpuesto('granizados')
    expect(s.tipo).toBe('NINGUNO')
    expect(s.razon).toMatch(/contador/)
  })

  it('el tope de 3.500 UVT en 2026 son $183.309.000', () => {
    expect(TOPE_PESOS).toBe(183_309_000)
  })
})

describe('perfil: vender en la calle', () => {
  it('un negocio de antes sigue saliendo a la calle', () => {
    expect(leerPerfil('{"nombre":"Dopamina","rubro":"granizados","equipo":true,"fiados":true}').calle).toBeUndefined()
    expect(PERFIL_ANTIGUO.calle).toBeUndefined()
  })

  it('solo se guarda cuando NO sale a la calle', () => {
    expect(JSON.parse(textoPerfil({ ...PERFIL_ANTIGUO, nombre: 'Café Luna' })).calle).toBeUndefined()
    const local = leerPerfil(textoPerfil({ ...PERFIL_ANTIGUO, nombre: 'Café Luna', calle: false }))
    expect(local.calle).toBe(false)
  })
})
