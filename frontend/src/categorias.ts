import { TIPOS, etiquetaTipo, palabraItem, tiposDelNegocio, type Perfil } from './perfil'
import type { Producto } from './tipos'

/** Un grupo de productos en Vender o Inventario: una categoría del dueño o, sin categorías, un tipo. */
export interface Grupo {
  clave: string
  titulo: string
  items: Producto[]
}

const SIN_CATEGORIA = 'Otros'

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

const limpia = (p: Producto) => p.categoria?.trim() ?? ''

/** El negocio usa categorías en cuanto un producto tiene una. Si ninguno la tiene, todo sigue agrupado por tipo. */
export function usaCategorias(productos: Producto[]): boolean {
  return productos.some(p => limpia(p) !== '')
}

/**
 * Agrupa `items` para los chips de Vender y los títulos de Inventario.
 * Con categorías: una por cada nombre (sin importar mayúsculas), en el orden en que salen los productos, y los que no
 * tienen van al final en «Otros». Sin categorías: por tipo, como siempre.
 * `usar` se calcula con TODOS los productos: una búsqueda no puede cambiar la forma de agrupar.
 */
export function agrupar(items: Producto[], perfil: Perfil, usar: boolean): Grupo[] {
  if (!usar) {
    return TIPOS
      // Sin tamaños (crochet, tienda…) el título es «Productos», no «Normal»
      .map(t => ({ clave: 't:' + t, titulo: t === 'NORMAL' && tiposDelNegocio(perfil).length === 1 ? mayuscula(palabraItem(perfil, true)) : etiquetaTipo(perfil, t), items: items.filter(p => p.tipo === t) }))
      .filter(g => g.items.length > 0)
  }
  const grupos = new Map<string, Grupo>()
  const sin: Producto[] = []
  for (const p of items) {
    const nombre = limpia(p)
    if (!nombre) { sin.push(p); continue }
    const clave = 'c:' + nombre.toLowerCase()
    const g = grupos.get(clave)
    if (g) g.items.push(p)
    else grupos.set(clave, { clave, titulo: nombre, items: [p] })
  }
  const lista = [...grupos.values()]
  if (sin.length) lista.push({ clave: 'c:', titulo: SIN_CATEGORIA, items: sin })
  return lista
}

/** Las categorías que ya existen, para sugerirlas al escribir un producto nuevo. */
export function categoriasExistentes(productos: Producto[]): string[] {
  const vistas = new Map<string, string>()
  for (const p of productos) {
    const c = limpia(p)
    if (c && !vistas.has(c.toLowerCase())) vistas.set(c.toLowerCase(), c)
  }
  return [...vistas.values()]
}
