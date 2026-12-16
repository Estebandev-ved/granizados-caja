import type { Perfil } from './perfil'

/**
 * Cómo le compra cada negocio a su proveedor. No todos arman pedido (hay quien produce o compra suelto), así que se
 * puede apagar; y los que sí, cuentan cómo compran y cada cuánto: la caja ajusta los días que cubre el pedido, lo que
 * pasa al terminar y el consejo que se le muestra.
 */
export type ComoCompra = 'whatsapp' | 'visita' | 'llamada' | 'web'

export interface Compra {
  /** Solo se guarda cuando es false: no arma pedidos. */
  activa?: false
  como?: ComoCompra
  /** Cada cuántos días hace el pedido. */
  cada?: number
  /** Lo que el dueño quiere acordarse del proveedor (mínimo de compra, días de despacho…). */
  nota?: string
}

export const COMO: { id: ComoCompra; texto: string }[] = [
  { id: 'whatsapp', texto: 'Le escribo por WhatsApp' },
  { id: 'visita', texto: 'Voy a la tienda o bodega' },
  { id: 'llamada', texto: 'Lo llamo' },
  { id: 'web', texto: 'Por su página o app' },
]

export const CADA: { dias: number; texto: string }[] = [
  { dias: 1, texto: 'Todos los días' },
  { dias: 3, texto: 'Cada 3 días' },
  { dias: 7, texto: 'Cada semana' },
  { dias: 15, texto: 'Cada 15 días' },
  { dias: 30, texto: 'Cada mes' },
]

export const MAX_NOTA_COMPRA = 200
/** Los días que ofrece el panel del pedido (el servidor calcula la cobertura para cualquiera de estos). */
export const DIAS_PEDIDO = [4, 7, 10, 14]

export function limpiarCompra(v: unknown): Compra | undefined {
  if (!v || typeof v !== 'object') return undefined
  const c = v as Record<string, unknown>
  const r: Compra = {}
  if (c.activa === false) r.activa = false
  if (typeof c.como === 'string' && COMO.some(x => x.id === c.como)) r.como = c.como as ComoCompra
  if (typeof c.cada === 'number' && CADA.some(x => x.dias === c.cada)) r.cada = c.cada
  if (typeof c.nota === 'string' && c.nota.trim()) r.nota = c.nota.trim().replace(/\s+/g, ' ').slice(0, MAX_NOTA_COMPRA)
  return Object.keys(r).length ? r : undefined
}

/** ¿Arma pedidos? Sí, salvo que el dueño lo haya apagado. */
export const usaPedido = (p: Perfil) => p.compra?.activa !== false

/** Los días de cobertura con que abre el pedido: el más cercano de los que ofrece el panel a lo que él dice (o ninguno). */
export function diasDePedido(p: Perfil): number | undefined {
  const cada = p.compra?.cada
  if (!cada) return undefined
  return DIAS_PEDIDO.reduce((a, b) => (Math.abs(b - cada) < Math.abs(a - cada) ? b : a))
}

export const compraPorWhatsApp = (p: Perfil) => (p.compra?.como ?? 'whatsapp') === 'whatsapp'

/** Lo que dice el botón de Hoy según cómo compra. */
export function textoBotonPedido(p: Perfil): string {
  switch (p.compra?.como) {
    case 'visita': return 'Lista para llevar a la tienda'
    case 'llamada': return 'Lista para cuando lo llames'
    case 'web': return 'Lista para copiar a su página'
    default: return 'Al proveedor, por WhatsApp'
  }
}

/** Un consejo de acuerdo a cómo y cada cuánto compra. */
export function consejoDeCompra(p: Perfil): string | null {
  const { como, cada } = p.compra ?? {}
  if (!como && !cada) return null
  const ritmo = !cada ? '' : cada === 1 ? 'Compras todos los días: pide poco y fresco, y mira lo que se acabó al cerrar la caja.'
    : cada <= 3 ? `Compras cada ${cada} días: el pedido cubre poco, así que no te quedes corto en lo que más se vende.`
    : cada <= 7 ? 'Compras cada semana: pide para 7 días y deja un colchón de lo que más sale.'
    : 'Compras cada ' + (cada >= 30 ? 'mes' : cada + ' días') + ': pide con calma y cuenta el inventario antes, para no comprar lo que ya tienes.'
  const forma = como === 'visita' ? ' Llévate la lista impresa o en el celular: así no se te olvida nada en la tienda.'
    : como === 'llamada' ? ' Ten la lista a la mano antes de llamar y anota lo que te confirmen.'
    : como === 'web' ? ' Copia la lista y pégala en su página o app para armar el carrito.'
    : ' Te armamos el mensaje listo para enviarlo por WhatsApp.'
  return ritmo + forma
}
