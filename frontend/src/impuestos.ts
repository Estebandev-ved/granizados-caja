import type { Param, Producto } from './tipos'
import type { Rubro } from './perfil'

/**
 * Impuestos (IVA o impuesto al consumo). Los precios de la caja ya son los que paga el cliente, con el impuesto incluido
 * (como pide el Estatuto del Consumidor): la app solo saca de cada venta la parte que es impuesto, para decirle al dueño
 * cuánto le debe a la DIAN. NO genera facturas ni documentos para la DIAN.
 */
export type TipoImpuesto = 'NINGUNO' | 'IVA' | 'CONSUMO'

export interface ConfigImpuesto {
  tipo: TipoImpuesto
  /** Porcentaje general; cada producto puede llevar el suyo. */
  tarifa: number
}

export const SIN_IMPUESTO: ConfigImpuesto = { tipo: 'NINGUNO', tarifa: 0 }

/**
 * Valor de la UVT y tope para no ser responsable de IVA: DIAN, año 2026 (3.500 UVT). Cambian cada enero: hay que
 * actualizarlos aquí y en `docs/IMPUESTOS.md`.
 */
export const ANIO_NORMA = 2026
export const UVT = 52_374
export const TOPE_UVT = 3_500
export const TOPE_PESOS = UVT * TOPE_UVT

/** Tarifas de uso común que se ofrecen para un producto: excluido, reducida, consumo y general. */
export const TARIFAS_COMUNES = [0, 5, 8, 19]

export function leerImpuesto(params: Pick<Param, 'clave' | 'valor'>[] | undefined): ConfigImpuesto {
  const valor = (c: string) => params?.find(p => p.clave === c)?.valor?.trim() ?? ''
  const tipo = valor('IMPUESTO_TIPO')
  if (tipo !== 'IVA' && tipo !== 'CONSUMO') return SIN_IMPUESTO
  const t = parseInt(valor('IMPUESTO_TARIFA'), 10)
  return { tipo, tarifa: Number.isFinite(t) ? Math.max(0, Math.min(30, t)) : 0 }
}

/** La tarifa que lleva un producto: la suya o la general. 0 si el negocio no cobra impuestos. */
export function tarifaDe(cfg: ConfigImpuesto, p: Pick<Producto, 'tarifaImpuesto'>): number {
  if (cfg.tipo === 'NINGUNO') return 0
  return p.tarifaImpuesto ?? cfg.tarifa
}

/** Del valor con impuesto incluido, cuánto es impuesto (redondeado al peso). Hace la misma cuenta que el servidor. */
export function impuestoIncluido(conImpuesto: number, tarifa: number): number {
  if (conImpuesto <= 0 || tarifa <= 0) return 0
  const base = Math.floor((conImpuesto * 100 + (100 + tarifa) / 2) / (100 + tarifa))
  return conImpuesto - base
}

export function nombreImpuesto(tipo: TipoImpuesto): string {
  return tipo === 'IVA' ? 'IVA' : tipo === 'CONSUMO' ? 'impuesto al consumo' : 'sin impuesto'
}

export interface Sugerencia {
  tipo: TipoImpuesto
  tarifa: number
  /** Por qué se sugiere, en palabras de todos los días. */
  razon: string
}

/**
 * Lo que se le sugiere al dueño según lo que vende. Es una guía, no asesoría tributaria: la ley cambia y cada caso
 * (régimen, tamaño, si es franquicia) es distinto, así que siempre se le dice que lo confirme con su contador.
 * - Comida o bebida preparada para consumir ahí, llevar o domicilio (restaurante, cafetería, panadería): impuesto al
 *   consumo del 8 % (Estatuto Tributario, art. 512-1 y ss.). Las franquicias facturan IVA en vez de consumo.
 * - Otros productos: IVA general del 19 % (algunos bienes son excluidos o van al 5 %: eso se pone por producto).
 */
export function sugerirImpuesto(rubro: Rubro): Sugerencia {
  if (rubro === 'cafe' || rubro === 'comida') {
    return { tipo: 'CONSUMO', tarifa: 8, razon: 'Vendes comida o bebida lista para consumir, llevar o domicilio: la ley le pone el impuesto al consumo del 8 %.' }
  }
  if (rubro === 'granizados') {
    // Con licor entran impuestos propios (los de licores, que cambian por departamento): no se adivina
    return { tipo: 'NINGUNO', tarifa: 0, razon: 'Si tus bebidas llevan licor tienen impuestos propios que cambian por departamento. Confírmalo con tu contador antes de prender uno.' }
  }
  if (rubro === 'belleza') {
    return { tipo: 'NINGUNO', tarifa: 0, razon: 'Si tus ventas del año no pasan de 3.500 UVT normalmente no eres responsable de IVA: déjalo sin impuesto. Si sí lo eres, los servicios de belleza llevan IVA del 19 %. Confírmalo con tu contador.' }
  }
  if (rubro === 'artesanias' || rubro === 'tienda') {
    return { tipo: 'NINGUNO', tarifa: 0, razon: 'Si tus ventas del año no pasan de 3.500 UVT normalmente no eres responsable de IVA: déjalo sin impuesto. Confírmalo con tu contador.' }
  }
  return { tipo: 'IVA', tarifa: 19, razon: 'Para la mayoría de productos el IVA es del 19 %. Si alguno es excluido o va al 5 %, se lo cambias a ese producto.' }
}
