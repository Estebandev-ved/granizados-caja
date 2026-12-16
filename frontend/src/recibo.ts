import type { Perfil } from './perfil'
import type { VentaReciente } from './tipos'

/**
 * El recibo de una venta para imprimir (papel de impresora de tickets de 58 u 80 mm, o una hoja). Es un comprobante de
 * venta del negocio, NO una factura electrónica: eso sigue en el sistema de facturación que use el negocio.
 */
export interface DatosRecibo {
  nit?: string
  direccion?: string
  telefono?: string
  /** Mensaje al final: «Gracias por tu compra». */
  pie?: string
}

export const MAX_RECIBO = { nit: 30, direccion: 60, telefono: 20, pie: 100 }

export function limpiarRecibo(v: unknown): DatosRecibo | undefined {
  if (!v || typeof v !== 'object') return undefined
  const o = v as Record<string, unknown>
  const r: DatosRecibo = {}
  for (const k of Object.keys(MAX_RECIBO) as (keyof DatosRecibo)[]) {
    const t = o[k]
    if (typeof t === 'string' && t.trim()) r[k] = t.trim().replace(/\s+/g, ' ').slice(0, MAX_RECIBO[k])
  }
  return Object.keys(r).length ? r : undefined
}

export interface ReciboArmado {
  negocio: string
  datos: string[]
  titulo: string
  numero: string
  fecha: string
  lineas: { texto: string; valor: string }[]
  total: string
  pago: string
  pie: string
  aviso: string
}

/** Cómo se pagó una línea, en palabras. */
const pagoDe = (v: VentaReciente): string =>
  v.metodo === 'EFECTIVO' ? 'Efectivo' : v.metodo === 'MIXTO' ? 'Efectivo y Nequi' : v.metodo === 'FIADO' ? 'Fiado (por cobrar)' : v.metodo === 'REGALO' ? 'Regalo' : v.medio ?? 'Nequi'

/** Todo lo que se cobró junto con esa venta (lo que se marcó en «Varios a la vez»), en el orden en que se anotó. */
export function ventasDeLaCompra(v: VentaReciente, todas: readonly VentaReciente[]): VentaReciente[] {
  if (!v.compra) return [v]
  const juntas = todas.filter(u => u.compra === v.compra && (u.vendedor || '') === (v.vendedor || '')
    && u.metodo !== 'CONSUMO' && u.metodo !== 'FALTANTE')
  return juntas.length ? [...juntas].reverse() : [v]
}

/** Las líneas del recibo, ya con texto: la pantalla solo las pinta. `dia` es la fecha ("2026-12-15") de la venta. */
export function armarRecibo(ventas: readonly VentaReciente[], perfil: Perfil, dia: string, pesos: (n: number) => string): ReciboArmado {
  const d = perfil.recibo ?? {}
  const v = ventas[0]
  const total = ventas.reduce((a, x) => a + x.total, 0)
  const pagos = [...new Set(ventas.map(pagoDe))]
  return {
    negocio: perfil.nombre || 'Mi negocio',
    datos: [d.nit ? 'NIT ' + d.nit : '', d.direccion ?? '', d.telefono ? 'Tel. ' + d.telefono : ''].filter(Boolean),
    titulo: 'Recibo de venta',
    numero: v.clientUid.replace(/-/g, '').slice(0, 6).toUpperCase(),
    fecha: dia.split('-').reverse().join('/') + ' ' + v.hora,
    lineas: ventas.flatMap(x => {
      const cant = x.cantidad ?? 1
      return [
        { texto: (cant > 1 ? cant + ' × ' : '') + x.sabor, valor: pesos(x.total) },
        ...(cant > 1 ? [{ texto: '   (' + pesos(Math.round(x.total / cant)) + ' c/u)', valor: '' }] : []),
      ]
    }),
    total: pesos(total),
    pago: pagos.join(' + '),
    pie: d.pie ?? 'Gracias por tu compra',
    aviso: 'Comprobante de venta. No es factura electrónica.',
  }
}
