import { describe, expect, it } from 'vitest'
import { NOVEDADES, PROXIMAMENTE, novedadesSinVer, paraPerfil, textoMeSirve, type Novedad } from './novedades'
import { PERFIL_ANTIGUO, type Perfil } from './perfil'

const lista: Novedad[] = [
  { id: '2026-12-15', titulo: 'C', items: [{ icono: 'a', texto: 'x' }] },
  { id: '2026-12-14.2', titulo: 'B', items: [{ icono: 'a', texto: 'x' }] },
  { id: '2026-12-14.1', titulo: 'A', items: [{ icono: 'a', texto: 'x', si: (p: Perfil) => p.equipo }] },
]

describe('novedades', () => {
  it('las ids van de más nueva a más vieja', () => {
    const ids = NOVEDADES.map(n => n.id)
    expect([...ids].sort().reverse()).toEqual(ids)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('muestra solo lo que no ha visto, con tope', () => {
    expect(novedadesSinVer('2026-12-14.2', PERFIL_ANTIGUO, 3, lista).map(n => n.id)).toEqual(['2026-12-15'])
    expect(novedadesSinVer('2026-12-15', PERFIL_ANTIGUO, 3, lista)).toEqual([])
    expect(novedadesSinVer(null, { ...PERFIL_ANTIGUO, equipo: true }, 2, lista).map(n => n.id)).toEqual(['2026-12-15', '2026-12-14.2'])
  })

  it('salta las que no le sirven a este negocio', () => {
    expect(paraPerfil(lista, { ...PERFIL_ANTIGUO, equipo: false }).map(n => n.id)).toEqual(['2026-12-15', '2026-12-14.2'])
    expect(paraPerfil(lista, { ...PERFIL_ANTIGUO, equipo: true })).toHaveLength(3)
  })

  it('lo que viene tiene ids y textos distintos', () => {
    expect(new Set(PROXIMAMENTE.map(p => p.id)).size).toBe(PROXIMAMENTE.length)
    expect(new Set(PROXIMAMENTE.map(textoMeSirve)).size).toBe(PROXIMAMENTE.length)
    expect(PROXIMAMENTE.every(p => textoMeSirve(p).length <= 500)).toBe(true)
  })
})
