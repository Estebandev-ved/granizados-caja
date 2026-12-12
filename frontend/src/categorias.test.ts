import { describe, expect, it } from 'vitest'
import { agrupar, categoriasExistentes, usaCategorias } from './categorias'
import { PERFIL_ANTIGUO, etiquetaTipo, leerPerfil, palabraItem, textoPerfil } from './perfil'
import type { Producto, Tipo } from './tipos'

let id = 0
const prod = (sabor: string, tipo: Tipo = 'NORMAL', categoria?: string): Producto => ({
  id: ++id, sabor, tipo, nombre: sabor, precio: 3000, costo: 0, stock: 5, stockMinimo: 1, activo: true, orden: id, categoria,
})

describe('agrupar', () => {
  it('sin categorías agrupa por tipo, como siempre', () => {
    const ps = [prod('Margarita'), prod('Piña colada', 'CREMOSO'), prod('Mojito')]
    expect(usaCategorias(ps)).toBe(false)
    const g = agrupar(ps, PERFIL_ANTIGUO, false)
    expect(g.map(x => x.titulo)).toEqual(['Normal', 'Cremoso'])
    expect(g[0].items.map(p => p.sabor)).toEqual(['Margarita', 'Mojito'])
  })

  it('con categorías agrupa por ellas, sin importar mayúsculas, y deja «Otros» al final', () => {
    const ps = [prod('Tinto', 'NORMAL', 'Bebidas'), prod('Pan de bono', 'NORMAL', 'Panadería'), prod('Capuchino', 'GRANDE', 'bebidas'), prod('Servilletas')]
    expect(usaCategorias(ps)).toBe(true)
    const g = agrupar(ps, PERFIL_ANTIGUO, true)
    expect(g.map(x => x.titulo)).toEqual(['Bebidas', 'Panadería', 'Otros'])
    expect(g[0].items.map(p => p.sabor)).toEqual(['Tinto', 'Capuchino'])
  })

  it('una categoría en blanco cuenta como sin categoría', () => {
    expect(usaCategorias([prod('Tinto', 'NORMAL', '   ')])).toBe(false)
  })

  it('una búsqueda no cambia la forma de agrupar', () => {
    const todos = [prod('Tinto', 'NORMAL', 'Bebidas'), prod('Servilletas')]
    // Solo queda el que no tiene categoría, pero el negocio sí las usa: va en «Otros», no por tipo
    expect(agrupar([todos[1]], PERFIL_ANTIGUO, usaCategorias(todos)).map(x => x.titulo)).toEqual(['Otros'])
  })

  it('sugiere las categorías que ya existen una sola vez', () => {
    const ps = [prod('A', 'NORMAL', 'Bebidas'), prod('B', 'NORMAL', 'bebidas'), prod('C', 'NORMAL', 'Panadería'), prod('D')]
    expect(categoriasExistentes(ps)).toEqual(['Bebidas', 'Panadería'])
  })
})

describe('nombres propios de los tipos', () => {
  it('el nombre del dueño le gana al del rubro', () => {
    const p = leerPerfil(JSON.stringify({ nombre: 'Café Luna', rubro: 'cafe', etiquetas: { NORMAL: 'Sencillo', GRANDE: ' Doble ' } }))
    expect(etiquetaTipo(p, 'GRANDE')).toBe('Doble')
    expect(etiquetaTipo(p, 'CREMOSO')).toBe('Especial') // el del rubro
  })

  it('se guardan solo los que tienen texto y caben', () => {
    const p = { ...PERFIL_ANTIGUO, nombre: 'X', etiquetas: { NORMAL: '  ', GRANDE: 'Familiar de la casa muy largo' } }
    const j = JSON.parse(textoPerfil(p))
    expect(j.etiquetas).toEqual({ GRANDE: 'Familiar de la' })
    expect(JSON.parse(textoPerfil({ ...PERFIL_ANTIGUO, nombre: 'X' })).etiquetas).toBeUndefined()
  })

  it('un perfil de antes sigue igual', () => {
    expect(leerPerfil('{"nombre":"Dopamina","rubro":"granizados","equipo":true,"fiados":true}').etiquetas).toBeUndefined()
  })
})

describe('palabra del rubro', () => {
  it('sabor en granizados y producto en lo demás', () => {
    expect(palabraItem(PERFIL_ANTIGUO)).toBe('sabor')
    expect(palabraItem(PERFIL_ANTIGUO, true)).toBe('sabores')
    expect(palabraItem({ ...PERFIL_ANTIGUO, rubro: 'cafe' }, true)).toBe('productos')
  })
})
