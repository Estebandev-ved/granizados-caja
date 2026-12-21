import { sesion } from './api'
import type { DatosMesa, Producto, ResumenMesas } from './tipos'

/**
 * Negocios que atienden en mesas (restaurantes, bares, cafés). El perfil guarda los nombres de las mesas
 * (`Perfil.mesas`); cada venta lleva el de la suya, y de ahí sale cuánto deja cada mesa y qué se pide más.
 * Las cuentas abiertas (lo que va pidiendo cada mesa antes de cobrar) viven en este celular.
 */

export const MAX_MESAS = 40
/** Cabe en el chip y en la columna del servidor (20). */
export const MAX_NOMBRE_MESA = 16

/** Mesa 1, Mesa 2… hasta `n`. */
export function mesasPorDefecto(n: number): string[] {
  const cuantas = Math.max(1, Math.min(MAX_MESAS, Math.floor(n) || 1))
  return Array.from({ length: cuantas }, (_, i) => 'Mesa ' + (i + 1))
}

/** Nombres con texto, sin espacios de más, sin repetir (sin importar mayúsculas), en su largo máximo y hasta el tope. */
export function limpiarMesas(entrada: unknown): string[] {
  if (!Array.isArray(entrada)) return []
  const vistos = new Set<string>()
  const limpias: string[] = []
  for (const x of entrada) {
    if (typeof x !== 'string') continue
    const nombre = x.trim().replace(/\s+/g, ' ').slice(0, MAX_NOMBRE_MESA).trim()
    if (!nombre || vistos.has(nombre.toLowerCase())) continue
    vistos.add(nombre.toLowerCase())
    limpias.push(nombre)
    if (limpias.length >= MAX_MESAS) break
  }
  return limpias
}

/** El nombre de la mesa que sigue: «Mesa 9» si la última era «Mesa 8», sin chocar con ninguno que ya exista. */
export function siguienteMesa(mesas: readonly string[]): string {
  const existentes = new Set(mesas.map(m => m.toLowerCase()))
  for (let i = mesas.length + 1; i <= MAX_MESAS + 1; i++) {
    const candidata = 'Mesa ' + i
    if (!existentes.has(candidata.toLowerCase())) return candidata
  }
  return 'Mesa'
}

/** Lo que lleva pedido cada mesa que sigue abierta: mesa → (producto → cuántos). */
export type Cuentas = Record<string, Record<number, number>>

export const claveCuentas = () => 'gz_mesas_cuentas:' + sesion.negocioId

export function leerCuentas(): Cuentas {
  try {
    const crudo = JSON.parse(localStorage.getItem(claveCuentas()) ?? '{}') as unknown
    if (!crudo || typeof crudo !== 'object' || Array.isArray(crudo)) return {}
    const limpias: Cuentas = {}
    for (const [mesa, items] of Object.entries(crudo as Record<string, unknown>)) {
      if (!items || typeof items !== 'object') continue
      const cuenta: Record<number, number> = {}
      for (const [id, n] of Object.entries(items as Record<string, unknown>)) {
        if (typeof n === 'number' && n > 0 && Number.isFinite(Number(id))) cuenta[Number(id)] = Math.min(99, Math.floor(n))
      }
      if (Object.keys(cuenta).length) limpias[mesa] = cuenta
    }
    return limpias
  } catch {
    return {}
  }
}

export function guardarCuentas(c: Cuentas): void {
  try {
    if (Object.keys(c).length) localStorage.setItem(claveCuentas(), JSON.stringify(c))
    else localStorage.removeItem(claveCuentas())
  } catch { /* modo privado: la cuenta sigue en pantalla, pero no sobrevive a cerrar la app */ }
}

/** Suma (o resta, con n negativo) `n` de un producto a la cuenta de una mesa. Una cuenta que queda vacía desaparece. */
export function sumarACuenta(c: Cuentas, mesa: string, productoId: number, n: number): Cuentas {
  const cuenta = { ...(c[mesa] ?? {}) }
  const cantidad = Math.max(0, Math.min(99, (cuenta[productoId] ?? 0) + n))
  if (cantidad) cuenta[productoId] = cantidad
  else delete cuenta[productoId]
  const nuevas = { ...c }
  if (Object.keys(cuenta).length) nuevas[mesa] = cuenta
  else delete nuevas[mesa]
  return nuevas
}

export function sinCuenta(c: Cuentas, mesa: string): Cuentas {
  const nuevas = { ...c }
  delete nuevas[mesa]
  return nuevas
}

/** Lo que va pidiendo una mesa, a precio de lista (sin promos): para el letrerito de cada mesa. */
export function totalDeCuenta(cuenta: Record<number, number> | undefined, productos: readonly Producto[]): number {
  if (!cuenta) return 0
  return productos.reduce((a, p) => a + (cuenta[p.id] ?? 0) * p.precio, 0)
}

/** Cuántos productos lleva pedidos una mesa. */
export function unidadesDeCuenta(cuenta: Record<number, number> | undefined): number {
  return cuenta ? Object.values(cuenta).reduce((a, n) => a + n, 0) : 0
}

/**
 * Las mesas del perfil con sus números del periodo: las que no vendieron salen en cero (así se ve cuál no se usó) y las
 * que ya no están en el perfil pero sí vendieron (se renombraron o se quitaron) siguen apareciendo.
 */
export function mesasConDatos(r: ResumenMesas, nombres: readonly string[]): DatosMesa[] {
  const vendidas = new Map(r.mesas.map(m => [m.nombre.toLowerCase(), m]))
  const sinVender: DatosMesa[] = nombres
    .filter(n => !vendidas.has(n.toLowerCase()))
    .map(nombre => ({ nombre, total: 0, ganancia: 0, cuentas: 0, unidades: 0, ticket: 0, porcentaje: 0, platos: [] }))
  return [...r.mesas, ...sinVender]
}

/** Frases cortas que dicen qué hacer con lo que muestran los números. Sin datos suficientes no dicen nada. */
export function lecturaDeMesas(r: ResumenMesas): string[] {
  const frases: string[] = []
  if (r.mesas.length >= 2 && r.mejor && r.menor) {
    const primera = r.mesas[0]
    const ultima = r.mesas[r.mesas.length - 1]
    frases.push(`${primera.nombre} es la que más deja (${primera.porcentaje} % de lo vendido en mesas) y ${ultima.nombre} la que menos.`)
  }
  const conCuentas = r.mesas.filter(m => m.cuentas >= 3)
  if (conCuentas.length >= 2) {
    const masRotacion = [...conCuentas].sort((a, b) => b.cuentas - a.cuentas)[0]
    const mejorTicket = [...conCuentas].sort((a, b) => b.ticket - a.ticket)[0]
    if (masRotacion.nombre !== mejorTicket.nombre) {
      frases.push(`${masRotacion.nombre} atiende más cuentas, pero en ${mejorTicket.nombre} cada cuenta deja más.`)
    }
  }
  if (r.masPedidos.length) {
    const top = r.masPedidos[0]
    frases.push(`Lo que más se pide: ${top.nombre} (${top.unidades}). Que no te falte.`)
  }
  return frases
}
