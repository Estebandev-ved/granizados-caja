import { describe, expect, it } from 'vitest'
import { aplicaPromo, diaSemana, leerPromo, PROMO_INICIAL, promoVigente, serializarPromo, textoDias, repartirEfectivo, repartirTotal, totalConPromo, totalMezclado, cobrarLineas, leerPromos, serializarPromos, totalConPromos, rentabilidad, nombrePromo, type Promo } from './promo'
import type { Producto } from './tipos'

const prod = (tipo: Producto['tipo'], precio: number): Producto =>
  ({ id: 1, sabor: 'Smirnoff', tipo, nombre: 'Smirnoff', precio, costo: 0, stock: 10, stockMinimo: 2, activo: true, orden: 1 })

const dosPorDiez: Promo = { ...PROMO_INICIAL, activa: true, dia: '2026-10-08' }

describe('promo por días de la semana', () => {
  const miercoles: Promo = { ...PROMO_INICIAL, activa: true, soloHoy: false, dias: [3] }

  it('sabe qué día de la semana es cada fecha', () => {
    expect(diaSemana('2026-11-04')).toBe(3) // miércoles
    expect(diaSemana('2026-11-08')).toBe(7) // domingo
    expect(diaSemana('2026-11-02')).toBe(1) // lunes
  })

  it('corre solo los días escogidos', () => {
    expect(promoVigente(miercoles, '2026-11-04')).toBe(true)
    expect(promoVigente(miercoles, '2026-11-05')).toBe(false)
    expect(promoVigente({ ...miercoles, activa: false }, '2026-11-04')).toBe(false)
  })

  it('se lee y se guarda sin perder los días, y descarta días raros', () => {
    expect(leerPromo(serializarPromo(miercoles)).dias).toEqual([3])
    expect(leerPromo('{"activa":true,"dias":[3,9,"x"]}').dias).toEqual([3])
    expect(leerPromo('').activa).toBe(false)
    expect(leerPromo('no es json').activa).toBe(false)
  })

  it('dice los días en español', () => {
    expect(textoDias([3])).toBe('miércoles')
    expect(textoDias([5, 1])).toBe('lunes y viernes')
    expect(textoDias([1, 3, 5])).toBe('lunes, miércoles y viernes')
  })
})

describe('promo 2 x $10.000', () => {
  it('cobra el combo por cada par y precio normal por la que sobra', () => {
    const normal = prod('NORMAL', 6000)
    expect(totalConPromo(dosPorDiez, normal, 1)).toBe(6000)
    expect(totalConPromo(dosPorDiez, normal, 2)).toBe(10000)
    expect(totalConPromo(dosPorDiez, normal, 3)).toBe(16000)
    expect(totalConPromo(dosPorDiez, normal, 4)).toBe(20000)
  })

  it('solo aplica a los tipos elegidos', () => {
    expect(aplicaPromo(dosPorDiez, prod('CREMOSO', 7000))).toBe(false)
    expect(totalConPromo(dosPorDiez, prod('GRANDE', 10000), 2)).toBe(20000)
    expect(aplicaPromo({ ...dosPorDiez, tipos: ['NORMAL', 'CREMOSO'] }, prod('CREMOSO', 7000))).toBe(true)
  })

  it('no aplica si el combo no ahorra nada', () => {
    expect(aplicaPromo({ ...dosPorDiez, precio: 12000 }, prod('NORMAL', 6000))).toBe(false)
  })

  it('funciona con otras cantidades, ej. 3 x $15.000', () => {
    const tres = { ...dosPorDiez, cantidad: 3, precio: 15000 }
    expect(totalConPromo(tres, prod('NORMAL', 6000), 3)).toBe(15000)
    expect(totalConPromo(tres, prod('NORMAL', 6000), 4)).toBe(21000)
  })

  it('"solo hoy" se apaga al cambiar el día, y "hasta que la apague" no', () => {
    expect(promoVigente(dosPorDiez, '2026-10-08')).toBe(true)
    expect(promoVigente(dosPorDiez, '2026-10-09')).toBe(false)
    expect(promoVigente({ ...dosPorDiez, soloHoy: false }, '2026-10-09')).toBe(true)
    expect(promoVigente({ ...dosPorDiez, activa: false }, '2026-10-08')).toBe(false)
  })
})

describe('promo con sabores distintos', () => {
  const a = { ...prod('NORMAL', 6000), id: 1 }
  const b = { ...prod('NORMAL', 6000), id: 2, sabor: 'Mojito', nombre: 'Mojito' }

  it('dos sabores distintos cuentan como un combo', () => {
    expect(totalMezclado(dosPorDiez, [{ p: a, cantidad: 1 }, { p: b, cantidad: 1 }])).toBe(10000)
  })

  it('tres unidades mezcladas: un combo y una suelta', () => {
    expect(totalMezclado(dosPorDiez, [{ p: a, cantidad: 2 }, { p: b, cantidad: 1 }])).toBe(16000)
  })

  it('un solo sabor sigue igual y lo que no aplica va a precio normal', () => {
    expect(totalMezclado(dosPorDiez, [{ p: a, cantidad: 2 }])).toBe(totalConPromo(dosPorDiez, a, 2))
    const cremoso = { ...prod('CREMOSO', 7000), id: 3 }
    expect(totalMezclado(dosPorDiez, [{ p: a, cantidad: 1 }, { p: cremoso, cantidad: 1 }])).toBe(13000)
  })

  it('reparte el total entre las líneas sin pasarse del precio normal', () => {
    const lineas = [{ p: a, cantidad: 1 }, { p: b, cantidad: 1 }]
    const partes = repartirTotal(lineas, 10000)
    expect(partes.reduce((x, n) => x + n, 0)).toBe(10000)
    partes.forEach(n => expect(n).toBeLessThanOrEqual(6000))
    expect(repartirTotal(lineas, 12000)).toEqual([6000, 6000])
  })

  it('reparte el efectivo entre las líneas sin pasarse de lo cobrado en cada una', () => {
    expect(repartirEfectivo([8000], 5000)).toEqual([5000])
    const partes = repartirEfectivo([6000, 4000], 5001)
    expect(partes.reduce((x, n) => x + n, 0)).toBe(5001)
    expect(partes[0]).toBeLessThanOrEqual(6000)
    expect(partes[1]).toBeLessThanOrEqual(4000)
    expect(repartirEfectivo([6000, 6000], 20000)).toEqual([6000, 6000])
    expect(repartirEfectivo([6000, 6000], 0)).toEqual([0, 0])
  })
})

describe('cobrarLineas (varios a la vez)', () => {
  const smirnoff = { id: 1, sabor: 'Smirnoff', tipo: 'NORMAL', nombre: 'Smirnoff', precio: 6000, costo: 0, stock: 9, stockMinimo: 2, activo: true, orden: 1 } as const
  const margarita = { ...smirnoff, id: 2, sabor: 'Margarita', nombre: 'Margarita' }
  const cremoso = { ...smirnoff, id: 3, sabor: 'Piña', nombre: 'Piña cremoso', tipo: 'CREMOSO', precio: 7000 } as const
  const promo2x10 = { ...PROMO_INICIAL, activa: true }

  it('sin promo cada línea va a precio normal (sin total) y el efectivo se reparte en un pago mixto', () => {
    const lineas = [{ p: smirnoff, cantidad: 2 }, { p: cremoso, cantidad: 1 }]
    const r = cobrarLineas(lineas, 'MIXTO', [], 10000)
    expect(r.map(l => l.total)).toEqual([undefined, undefined])
    expect(r.reduce((a, l) => a + (l.efectivo ?? 0), 0)).toBe(10000)
  })

  it('con promo mezcla sabores en el combo y el cremoso de afuera va normal', () => {
    const lineas = [{ p: smirnoff, cantidad: 1 }, { p: margarita, cantidad: 1 }, { p: cremoso, cantidad: 1 }]
    const total = totalMezclado(promo2x10, lineas)
    expect(total).toBe(10000 + 7000)
    const r = cobrarLineas(lineas, 'EFECTIVO', [promo2x10])
    expect(r.reduce((a, l) => a + (l.total ?? l.p.precio * l.cantidad), 0)).toBe(17000)
    expect(r[2].total).toBeUndefined()
  })
})

describe('varias promos a la vez', () => {
  const normal = (id: number, sabor: string): Producto => ({ id, sabor, tipo: 'NORMAL', nombre: sabor, precio: 6000, costo: 3000, stock: 9, stockMinimo: 2, activo: true, orden: id })
  const cremoso = (id: number, sabor: string, precio: number): Producto => ({ ...normal(id, sabor), tipo: 'CREMOSO', nombre: sabor + ' cremoso', precio, costo: 4000 })
  const refrescantes: Promo = { ...PROMO_INICIAL, activa: true, soloHoy: false, cantidad: 3, precio: 16000, tipos: ['NORMAL'], nombre: 'refrescantes' }
  const cremosos: Promo = { ...PROMO_INICIAL, activa: true, soloHoy: false, cantidad: 2, precio: 14000, tipos: ['CREMOSO'], nombre: 'cremosos' }

  it('se guardan como lista y una promo vieja (un objeto) se lee como lista de una', () => {
    const texto = serializarPromos([refrescantes, cremosos])
    expect(texto.length).toBeLessThan(500)
    expect(leerPromos(texto).map(p => nombrePromo(p, n => '$' + n))).toEqual(['3 refrescantes x $16000', '2 cremosos x $14000'])
    expect(leerPromos('{"activa":true,"cantidad":2,"precio":10000,"tipos":["NORMAL"]}')).toHaveLength(1)
    expect(leerPromos('')).toEqual([])
  })

  it('en la misma compra cada promo arma sus combos', () => {
    const lineas = [
      { p: normal(1, 'Smirnoff'), cantidad: 2 }, { p: normal(2, 'Mojito'), cantidad: 1 },
      { p: cremoso(3, 'Piña', 8000), cantidad: 2 },
    ]
    expect(totalConPromos([refrescantes, cremosos], lineas)).toBe(16000 + 14000)
    const r = cobrarLineas(lineas, 'NEQUI', [refrescantes, cremosos])
    expect(r.reduce((a, l) => a + (l.total ?? l.p.precio * l.cantidad), 0)).toBe(30000)
  })

  it('dice si la promo es rentable después de pagarle al trabajador', () => {
    const tarifas = { NORMAL: 1000, CREMOSO: 1500, GRANDE: 2000, CERVEZA: 0, PROMO: 0 }
    const r = rentabilidad(refrescantes, [normal(1, 'Smirnoff')], tarifas)
    // 16.000 − 3 × 3.000 de producto − 3 × 1.000 del trabajador = 4.000 (25 %)
    expect(r.quedaConTrabajador).toBe(4000)
    expect(r.pct).toBe(25)
    expect(r.veredicto).toBe('bien')

    const caro = rentabilidad({ ...refrescantes, precio: 11000 }, [normal(1, 'Smirnoff')], tarifas)
    expect(caro.veredicto).toBe('pierde')
    expect(caro.sugerido).toBe(15000)
  })

  it('cuenta el logo y el pitillo de cada granizado del combo (y no de la cerveza)', () => {
    const tarifas = { NORMAL: 1000, CREMOSO: 1500, GRANDE: 2000, CERVEZA: 0, PROMO: 0 }
    const sin = rentabilidad(refrescantes, [normal(1, 'Smirnoff')], tarifas)
    const con = rentabilidad(refrescantes, [normal(1, 'Smirnoff')], tarifas, 215)
    // 3 granizados × $215 de logo y pitillo
    expect(sin.quedaConTrabajador - con.quedaConTrabajador).toBe(645)
    expect(con.producto - sin.producto).toBe(645)
    const cerveza = { ...normal(2, 'Poker'), tipo: 'CERVEZA' as const }
    const sinCerveza = rentabilidad({ ...refrescantes, tipos: ['CERVEZA'] }, [cerveza], tarifas)
    const conCerveza = rentabilidad({ ...refrescantes, tipos: ['CERVEZA'] }, [cerveza], tarifas, 215)
    expect(conCerveza.producto).toBe(sinCerveza.producto)
  })

  it('avisa cuando el combo no le hace descuento a un producto o le falta el costo', () => {
    const tarifas = { NORMAL: 0, CREMOSO: 0, GRANDE: 0, CERVEZA: 0, PROMO: 0 }
    const r = rentabilidad(cremosos, [cremoso(1, 'Mora', 7000), cremoso(2, 'Piña', 8000)], tarifas)
    expect(r.sinDescuento.map(p => p.sabor)).toEqual(['Mora'])
    expect(r.aplica.map(p => p.sabor)).toEqual(['Piña'])
    expect(rentabilidad(refrescantes, [{ ...normal(1, 'Smirnoff'), costo: 0 }], tarifas).veredicto).toBe('sin-datos')
  })
})

describe('carta de Dopamina: las 5 promos prendidas todos los días', () => {
  const todos = { soloHoy: false, dia: '', dias: [], activa: true }
  const carta: Promo[] = [
    { ...PROMO_INICIAL, ...todos, cantidad: 2, precio: 13000, tipos: ['NORMAL'], nombre: 'refrescantes' },
    { ...PROMO_INICIAL, ...todos, cantidad: 3, precio: 19000, tipos: ['NORMAL'], nombre: 'refrescantes' },
    { ...PROMO_INICIAL, ...todos, cantidad: 2, precio: 18000, tipos: ['CREMOSO'], nombre: 'cremosos' },
    { ...PROMO_INICIAL, ...todos, cantidad: 2, precio: 15500, tipos: ['CREMOSO', 'NORMAL'], partes: [1, 1], nombre: '1 cremoso + 1 refrescante' },
    { ...PROMO_INICIAL, ...todos, cantidad: 5, precio: 35000, tipos: ['NORMAL', 'CREMOSO'], partes: [4, 1], nombre: '4 refrescantes + 1 cremoso' },
  ]
  const refre = { ...prod('NORMAL', 7000), id: 1 }
  const otroRefre = { ...prod('NORMAL', 7000), id: 2, sabor: 'Tussi', nombre: 'Tussi' }
  const cremoso = { ...prod('CREMOSO', 10000), id: 3, sabor: 'Coco Loco', nombre: 'Coco Loco' }
  const total = (r: number, c: number) => totalConPromos(carta, [{ p: refre, cantidad: r }, { p: cremoso, cantidad: c }].filter(l => l.cantidad))

  it('cobra cada combo de la carta', () => {
    expect(total(1, 0)).toBe(7000)
    expect(total(2, 0)).toBe(13000)
    expect(total(3, 0)).toBe(19000)
    expect(total(0, 2)).toBe(18000)
    expect(total(1, 1)).toBe(15500)
    // El de 4 + 1 a $35.000 sale más caro que 3 x $19.000 + (1 cremoso + 1 refrescante) x $15.500 = $34.500
    expect(total(4, 1)).toBe(34500)
    expect(totalConPromos([carta[4]], [{ p: refre, cantidad: 4 }, { p: cremoso, cantidad: 1 }])).toBe(35000)
  })

  it('escoge la combinación más barata para el cliente', () => {
    expect(total(4, 0)).toBe(26000) // 2 + 2, no 3 + 1 suelto (26.000 vs 26.000: empate, igual de barato)
    expect(total(5, 0)).toBe(32000) // 3 + 2
    expect(total(2, 1)).toBe(22500) // 1 cremoso + 1 refrescante y 1 suelto, o 2 + cremoso suelto (23.000)
    expect(total(0, 3)).toBe(28000) // 2 cremosos + 1 suelto
    expect(total(5, 2)).toBe(50000) // 3 + 2 refrescantes y 2 cremosos, o dos de 1 + 1 y 3 refrescantes
  })

  it('mezcla sabores y reparte lo cobrado sin pasarse del precio de cada uno', () => {
    const lineas = [{ p: refre, cantidad: 1 }, { p: otroRefre, cantidad: 3 }, { p: cremoso, cantidad: 1 }]
    expect(totalConPromos(carta, lineas)).toBe(34500)
    const cobradas = cobrarLineas(lineas, 'EFECTIVO', carta)
    expect(cobradas.reduce((a, l) => a + (l.total ?? l.p.precio * l.cantidad), 0)).toBe(34500)
    cobradas.forEach(l => expect(l.total ?? 0).toBeLessThanOrEqual(l.p.precio * l.cantidad))
  })

  it('con precios más bajos (universidad) no cobra de más: los combos que no ahorran no se usan', () => {
    const barato = { ...refre, precio: 6000 }
    expect(totalConPromos(carta, [{ p: barato, cantidad: 2 }])).toBe(12000)
    expect(totalConPromos(carta, [{ p: barato, cantidad: 3 }])).toBe(18000)
  })

  it('se guarda y se lee el combo mixto', () => {
    const leidas = leerPromos(serializarPromos(carta))
    expect(leidas).toHaveLength(5)
    expect(leidas[4].partes).toEqual([4, 1])
    expect(leidas[4].cantidad).toBe(5)
    expect(leerPromo('{"activa":true,"tipos":["NORMAL","CREMOSO"],"partes":[1,"x"]}').partes).toEqual([])
    expect(nombrePromo(leidas[3], n => '$' + n)).toBe('1 cremoso + 1 refrescante x $15500')
    expect(nombrePromo({ ...leidas[3], nombre: '' }, n => '$' + n)).toBe('1 cremoso + 1 normal x $15500')
    expect(serializarPromos(carta).length).toBeLessThan(2000)
  })
})

describe('promo de productos escogidos', () => {
  const uno = (id: number, precio: number): Producto => ({ ...prod('NORMAL', precio), id, sabor: 'P' + id, nombre: 'P' + id })
  const cafe = uno(1, 4000)
  const pan = uno(2, 3000)
  const jugo = uno(3, 6000)
  const dosCafes: Promo = { ...PROMO_INICIAL, activa: true, cantidad: 2, precio: 7000, productos: [1] }

  it('solo les aplica a los escogidos, así sean del mismo tipo', () => {
    expect(aplicaPromo(dosCafes, cafe)).toBe(true)
    expect(aplicaPromo(dosCafes, jugo)).toBe(false)
    expect(totalConPromos([dosCafes], [{ p: cafe, cantidad: 2 }])).toBe(7000)
    // Un café y un jugo no arman el combo de cafés
    expect(totalConPromos([dosCafes], [{ p: cafe, cantidad: 1 }, { p: jugo, cantidad: 1 }])).toBe(10000)
  })

  it('con dos promos, cada producto va en la suya', () => {
    const dosPanes: Promo = { ...dosCafes, precio: 5000, productos: [2] }
    const lineas = [{ p: cafe, cantidad: 2 }, { p: pan, cantidad: 2 }, { p: jugo, cantidad: 1 }]
    expect(totalConPromos([dosCafes, dosPanes], lineas)).toBe(7000 + 5000 + 6000)
    const [c, p, j] = cobrarLineas(lineas, 'EFECTIVO', [dosCafes, dosPanes]).map(l => l.total)
    expect([c! + p!, j]).toEqual([12000, undefined]) // lo de los combos se reparte entre los que entraron
  })

  it('se lee y se guarda con sus productos, y un combo por tipo no los lleva', () => {
    expect(leerPromos(serializarPromos([dosCafes]))[0].productos).toEqual([1])
    expect(leerPromos(serializarPromos([dosPorDiez]))[0].productos).toBeUndefined()
    expect(leerPromo('{"productos":[2,2,"x",-1],"tipos":["NORMAL"]}').productos).toEqual([2])
    const mixta: Promo = { ...dosCafes, tipos: ['NORMAL', 'CREMOSO'], partes: [1, 1] }
    expect(leerPromos(serializarPromos([mixta]))[0].productos).toBeUndefined()
  })
})
