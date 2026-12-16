import { diaBogota } from './estadoLocal'
import type { CategoriaGasto, LugarPlata } from './tipos'

/** Las categorías de gasto que trae la app. Un negocio puede escribir además las suyas (se guardan con su nombre). */
export const CATEGORIAS_GASTO: { valor: CategoriaGasto; texto: string }[] = [
  { valor: 'HIELO', texto: 'Hielo' },
  { valor: 'TRANSPORTE', texto: 'Transporte' },
  { valor: 'EMPAQUE', texto: 'Empaque' },
  { valor: 'INSUMOS', texto: 'Insumos' },
  { valor: 'TRABAJADORES', texto: 'Trabajadores' },
  { valor: 'ARRIENDO', texto: 'Arriendo' },
  { valor: 'SERVICIOS', texto: 'Servicios' },
  { valor: 'PUBLICIDAD', texto: 'Publicidad' },
  { valor: 'OTRO', texto: 'Otro' },
]

/**
 * Comprar los materiales que ya van en el costo de cada venta (esmaltes, hilo, café): sale de Mi plata pero no baja
 * la ganancia, que si no se restaría dos veces. El servidor la trata aparte (`Gasto.COMPRA_MATERIAL`).
 */
export const COMPRA_MATERIAL = 'COMPRA_MATERIAL'
const DE_MATERIALES = { valor: COMPRA_MATERIAL, texto: 'Compra de materiales' }

export const CATEGORIA_TEXTO: Record<CategoriaGasto, string> =
  Object.fromEntries([...CATEGORIAS_GASTO, DE_MATERIALES].map(c => [c.valor, c.texto]))

/** Largo máximo del nombre de una categoría propia (el mismo tope del servidor). */
export const MAX_CATEGORIA = 20

/**
 * Las categorías para escoger al anotar un gasto: las de la app y, antes de «Otro», las propias que el negocio ya usó.
 * Una propia que se llama igual que una de la app (sin importar mayúsculas) no se repite.
 */
export function categoriasParaElegir(usadas: readonly string[] | null | undefined, conMateriales = false): { valor: CategoriaGasto; texto: string }[] {
  const conocidas = new Set([...CATEGORIAS_GASTO, DE_MATERIALES].flatMap(c => [c.valor.toLowerCase(), c.texto.toLowerCase()]))
  const propias: { valor: CategoriaGasto; texto: string }[] = []
  for (const u of usadas ?? []) {
    const limpia = u.trim()
    if (!limpia || conocidas.has(limpia.toLowerCase())) continue
    conocidas.add(limpia.toLowerCase())
    propias.push({ valor: limpia, texto: limpia })
  }
  propias.sort((a, b) => a.texto.localeCompare(b.texto, 'es'))
  return [...(conMateriales ? [DE_MATERIALES] : []), ...CATEGORIAS_GASTO.slice(0, -1), ...propias, CATEGORIAS_GASTO[CATEGORIAS_GASTO.length - 1]]
}

/** Lo que escribió el dueño como categoría nueva → lo que se guarda: si coincide con una de la app, esa. */
export function categoriaEscrita(texto: string): CategoriaGasto {
  const limpia = texto.trim().replace(/\s+/g, ' ').slice(0, MAX_CATEGORIA)
  const igual = [...CATEGORIAS_GASTO, DE_MATERIALES].find(c => c.texto.toLowerCase() === limpia.toLowerCase() || c.valor.toLowerCase() === limpia.toLowerCase())
  return igual ? igual.valor : limpia
}

/** Cuántos días atrás se puede anotar o mover un gasto (el mismo tope del servidor). */
export const DIAS_ATRAS_GASTO = 90

/** El momento que se le pone a un gasto de otro día: mediodía de Bogotá de ese día ("2026-11-05"). */
export function mediodiaDe(dia: string): number {
  return Date.parse(dia + 'T12:00:00-05:00')
}

/** De dónde salió la plata de un gasto, como se le dice al dueño. */
export const LUGAR_GASTO: Record<LugarPlata, string> = { CAJA: 'De la caja', NEQUI: 'De Nequi', CASA: 'De la casa' }

/** Los cortes de los reportes. Todos se calculan en días de Bogotá. */
export type Periodo = 'hoy' | 'semana' | 'mes' | 'anio' | 'personalizado'

export const PERIODOS: Record<Periodo, string> = {
  hoy: 'Hoy', semana: 'Semana', mes: 'Mes', anio: 'Año', personalizado: 'Elegir',
}

/**
 * Le quita días a una fecha "2026-09-25". Va por mediodía UTC para que el cambio de día
 * coincida siempre con el de Bogotá (Colombia no cambia de hora, así que no hay trampa).
 */
export function restarDias(dia: string, n: number): string {
  return diaBogota(Date.parse(dia + 'T12:00:00Z') - n * 86400000)
}

/** El [desde, hasta] del periodo, ambos incluidos. */
export function rangoDe(
  periodo: Periodo,
  hoy: string,
  propios: { desde: string; hasta: string },
): { desde: string; hasta: string } {
  switch (periodo) {
    case 'hoy': return { desde: hoy, hasta: hoy }
    case 'semana': return { desde: restarDias(hoy, 6), hasta: hoy }
    case 'mes': return { desde: hoy.slice(0, 8) + '01', hasta: hoy }
    case 'anio': return { desde: hoy.slice(0, 5) + '01-01', hasta: hoy }
    default: return propios
  }
}

/** Variación porcentual contra el periodo anterior. Nulo si no hay base para comparar o no cambió. */
export function variacion(actual: number, anterior: number): { texto: string; pct: number; clase: string } | null {
  if (anterior <= 0) return null
  const pct = Math.round((actual - anterior) / anterior * 100)
  if (pct === 0) return null
  return { texto: (pct > 0 ? '▲ ' : '▼ ') + Math.abs(pct) + '% vs anterior', pct, clase: pct > 0 ? 'delta-up' : 'delta-down' }
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/** "2026-09-24" a "24 sep 26". */
export function fechaCorta(dia: string): string {
  const [a, m, d] = dia.split('-')
  return `${Number(d)} ${MESES[Number(m) - 1]} ${a.slice(2)}`
}

// ---------------------------------------------------------------- comparar semanas

export const DIAS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

/** Posición del día en la semana, con lunes = 0. */
export function diaDeSemana(dia: string): number {
  const [a, m, d] = dia.split('-').map(Number)
  return (new Date(Date.UTC(a, m - 1, d)).getUTCDay() + 6) % 7
}

export function lunesDe(dia: string): string {
  return restarDias(dia, diaDeSemana(dia))
}

export interface DiaSemana {
  dia: string
  total: number
  unidades: number
  /** Todavía no llega ese día (solo pasa en la semana en curso). */
  futuro: boolean
}

export interface Semana {
  /** El lunes de esa semana. */
  inicio: string
  dias: DiaSemana[]
  total: number
  unidades: number
}

/** Cuántas semanas completas hacia atrás se piden además de la actual. */
export const SEMANAS_ATRAS = 3

/** El rango que hay que pedir al servidor para armar las semanas: del lunes más viejo a hoy. */
export function rangoSemanas(hoy: string, atras = SEMANAS_ATRAS): { desde: string; hasta: string } {
  return { desde: restarDias(lunesDe(hoy), atras * 7), hasta: hoy }
}

/** Arma las semanas (lun-dom) de la más vieja a la actual, a partir de las ventas por día. */
export function armarSemanas(
  porDia: readonly { dia: string; total: number; unidades: number }[],
  hoy: string,
  atras = SEMANAS_ATRAS,
): Semana[] {
  const porFecha = new Map(porDia.map(d => [d.dia, d]))
  const lunesActual = lunesDe(hoy)
  const semanas: Semana[] = []
  for (let s = atras; s >= 0; s--) {
    const inicio = restarDias(lunesActual, s * 7)
    const dias: DiaSemana[] = []
    for (let i = 0; i < 7; i++) {
      const dia = restarDias(inicio, -i)
      const v = porFecha.get(dia)
      dias.push({ dia, total: v?.total ?? 0, unidades: v?.unidades ?? 0, futuro: dia > hoy })
    }
    semanas.push({
      inicio, dias,
      total: dias.reduce((a, d) => a + d.total, 0),
      unidades: dias.reduce((a, d) => a + d.unidades, 0),
    })
  }
  return semanas
}

/** Lo vendido en los primeros `n` días de la semana (para comparar justo hasta el mismo día). */
export function totalPrimerosDias(s: Semana, n: number): number {
  return s.dias.slice(0, n).reduce((a, d) => a + d.total, 0)
}

interface BarraDe { clave: number; nombre: string; unidades: number }

/** El de más unidades; null si no hubo ventas. */
function pico<T extends BarraDe>(datos: T[]): T | null {
  const conVenta = datos.filter(d => d.unidades > 0)
  return conVenta.length ? conVenta.reduce((a, b) => (b.unidades > a.unidades ? b : a)) : null
}

/** 0 → "12 de la noche", 9 → "9 a. m.", 12 → "12 del día", 15 → "3 p. m.". */
export function horaHablada(h: number): string {
  if (h === 0) return '12 de la noche'
  if (h === 12) return '12 del día'
  return h < 12 ? h + ' a. m.' : h - 12 + ' p. m.'
}

const vendidas = (n: number) => n + (n === 1 ? ' unidad' : ' unidades')

export function textoHoraPico(datos: BarraDe[]): string {
  const p = pico(datos)
  return p ? `Tu hora más movida: ${horaHablada(p.clave)} (${vendidas(p.unidades)}).` : 'Sin ventas en el periodo.'
}

export function textoDiaPico(datos: BarraDe[]): string {
  const p = pico(datos)
  return p ? `El día que más vendes: ${p.nombre} (${vendidas(p.unidades)}).` : 'Sin ventas en el periodo.'
}
