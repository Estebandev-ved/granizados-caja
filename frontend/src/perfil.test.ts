import { describe, expect, it } from 'vitest'
import { PERFIL_ANTIGUO, conNombreDeCuenta, conPalabra, deCaja, etiquetaTipo, iniciales, leerPerfil, nombreProveedor, palabra, textoPerfil, unidades, cajaPorEstrenar } from './perfil'

describe('perfil del negocio', () => {
  it('sin perfil guardado se comporta como siempre: todo prendido', () => {
    expect(leerPerfil(null)).toEqual(PERFIL_ANTIGUO)
    expect(leerPerfil('')).toEqual(PERFIL_ANTIGUO)
    expect(PERFIL_ANTIGUO.equipo && PERFIL_ANTIGUO.fiados).toBe(true)
  })

  it('un JSON dañado no rompe la app', () => {
    expect(leerPerfil('{no es json')).toEqual(PERFIL_ANTIGUO)
  })

  it('guarda y lee lo mismo, y recorta el nombre', () => {
    const p = { nombre: '  Café Luna  ', rubro: 'cafe' as const, equipo: false, fiados: true }
    const leido = leerPerfil(textoPerfil(p))
    expect(leido).toEqual({ nombre: 'Café Luna', rubro: 'cafe', equipo: false, fiados: true })
    expect(textoPerfil({ ...p, nombre: 'x'.repeat(100) }).length).toBeLessThan(500)
  })

  it('un rubro desconocido cae en granizados', () => {
    expect(leerPerfil('{"rubro":"inventado"}').rubro).toBe('granizados')
  })

  it('usa la palabra del rubro y su plural', () => {
    expect(unidades(PERFIL_ANTIGUO, 1)).toBe('1 granizado')
    expect(unidades(PERFIL_ANTIGUO, 3)).toBe('3 granizados')
    expect(palabra({ ...PERFIL_ANTIGUO, rubro: 'cafe' }, true)).toBe('productos')
    expect(etiquetaTipo({ ...PERFIL_ANTIGUO, rubro: 'comida' }, 'CREMOSO')).toBe('Combo')
  })

  it('arma iniciales para el monograma', () => {
    expect(iniciales('Café Luna')).toBe('CL')
    expect(iniciales('dopamina')).toBe('D')
    expect(iniciales('   ')).toBe('·')
  })

  it('el proveedor es del negocio: sin nombre se dice «tu proveedor»', () => {
    expect(nombreProveedor(PERFIL_ANTIGUO)).toBe('tu proveedor')
    const p = leerPerfil(textoPerfil({ ...PERFIL_ANTIGUO, nombre: 'Café Luna', proveedor: '  Café del Valle  ' }))
    expect(nombreProveedor(p)).toBe('Café del Valle')
    expect(JSON.parse(textoPerfil({ ...PERFIL_ANTIGUO, nombre: 'X' })).proveedor).toBeUndefined()
  })

  it('cambia «granizado» y «sabor» por la palabra del rubro, y en granizados no toca nada', () => {
    const cafe = { ...PERFIL_ANTIGUO, rubro: 'cafe' as const }
    expect(conPalabra(cafe, 'Cada granizado de más; 3 granizados')).toBe('Cada producto de más; 3 productos')
    expect(conPalabra(cafe, 'Granizados de regalo')).toBe('Productos de regalo')
    expect(conPalabra(cafe, 'Toca el sabor y los sabores')).toBe('Toca el producto y los productos')
    expect(conPalabra(PERFIL_ANTIGUO, 'Cada granizado, los sabores')).toBe('Cada granizado, los sabores')
  })
})

describe('el nombre de la cuenta de Antigravity', () => {
  it('manda sobre el del perfil guardado, sin tocar lo demás', () => {
    const p = leerPerfil(textoPerfil({ nombre: 'Viejo', rubro: 'cafe', equipo: false, fiados: true, color: 'azul' }))
    expect(conNombreDeCuenta(p, 'Café Luna')).toEqual({ ...p, nombre: 'Café Luna' })
  })

  it('sin cuenta de Antigravity deja el perfil como está', () => {
    expect(conNombreDeCuenta(PERFIL_ANTIGUO, '')).toBe(PERFIL_ANTIGUO)
  })
})

describe('cómo trabaja el equipo', () => {
  it('cajeros se guarda como comision:false y con comisión no se guarda nada', () => {
    const cajeros = textoPerfil({ ...PERFIL_ANTIGUO, rubro: 'cafe', comision: false })
    // El servidor busca exactamente esto en el texto del perfil
    expect(cajeros).toContain('"comision":false')
    expect(deCaja(leerPerfil(cajeros))).toBe(true)
    expect(textoPerfil({ ...PERFIL_ANTIGUO, comision: true })).not.toContain('comision')
    expect(deCaja(PERFIL_ANTIGUO)).toBe(false)
  })
})

describe('nombre del negocio dañado', () => {
  it('arregla el apóstrofo guardado byte por byte y deja quietas las tildes buenas', () => {
    const danado = String.fromCharCode(...new TextEncoder().encode('Ana’s Tejidos'))
    expect(leerPerfil(JSON.stringify({ nombre: danado, rubro: 'artesanias' })).nombre).toBe('Ana’s Tejidos')
    expect(leerPerfil(JSON.stringify({ nombre: 'Peña y José' })).nombre).toBe('Peña y José')
  })
})

describe('caja por estrenar', () => {
  const nueva = { perfil: null, meta: { valor: 0 }, hoy: { unidades: 0 }, ultimas: [], productos: [] }
  it('a un negocio nuevo se le hacen las preguntas, aunque ya haya puesto algún producto', () => {
    expect(cajaPorEstrenar(nueva, 7)).toBe(true)
    expect(cajaPorEstrenar({ ...nueva, productos: [{}] }, 7)).toBe(true)
  })
  it('al que ya venía usando la caja no se le pregunta nada', () => {
    expect(cajaPorEstrenar({ ...nueva, productos: [{}] }, 1)).toBe(false)
    expect(cajaPorEstrenar({ ...nueva, perfil: '{}' }, 7)).toBe(false)
    expect(cajaPorEstrenar({ ...nueva, ultimas: [{}] }, 7)).toBe(false)
  })
})

describe('colores propios de la marca', () => {
  it('se guardan y se leen; uno que no se lee o un fondo oscuro se ignoran', () => {
    const p = { nombre: 'X', rubro: 'cafe' as const, equipo: false, fiados: false, marca: '#41140E', fondo: '#F2EEE2' }
    const leido = leerPerfil(textoPerfil(p))
    expect(leido.marca).toBe('#41140e')
    expect(leido.fondo).toBe('#f2eee2')
    const malo = leerPerfil(JSON.stringify({ nombre: 'X', rubro: 'cafe', marca: '#ffe8a6', fondo: '#41140e' }))
    expect(malo.marca).toBeUndefined()
    expect(malo.fondo).toBeUndefined()
    expect('marca' in leerPerfil(JSON.stringify({ nombre: 'X', rubro: 'cafe' }))).toBe(false)
  })
})
