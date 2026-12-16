import { sesion } from './api'
import type { CategoriaGasto, LugarPlata } from './tipos'

/** Un gasto que este celular ya anotó: sirve para repetirlo con un toque y para sugerir categoría, monto y lugar. */
export interface GastoReciente {
  categoria: CategoriaGasto
  monto: number
  lugar: LugarPlata
  concepto: string
}

const MAX_RECIENTES = 12
const LUGARES: readonly string[] = ['CAJA', 'NEQUI', 'CASA']

export const claveGastos = () => 'gz_gastos_recientes:' + sesion.negocioId

/** El gasto nuevo va de primero; uno igual que ya estaba (mismo todo) no se repite. */
export function agregarReciente(lista: GastoReciente[], g: GastoReciente): GastoReciente[] {
  const igual = (o: GastoReciente) => o.categoria === g.categoria && o.monto === g.monto && o.lugar === g.lugar && o.concepto === g.concepto
  return [g, ...lista.filter(o => !igual(o))].slice(0, MAX_RECIENTES)
}

/** Los montos que más recientemente puso en esa categoría (sin repetir), para ofrecerlos como atajo. */
export function montosDe(lista: GastoReciente[], categoria: CategoriaGasto, max = 3): number[] {
  return [...new Set(lista.filter(g => g.categoria === categoria).map(g => g.monto))].slice(0, max)
}

/** De dónde salió la plata la última vez que anotó un gasto de esa categoría. */
export function lugarDe(lista: GastoReciente[], categoria: CategoriaGasto): LugarPlata | null {
  return lista.find(g => g.categoria === categoria)?.lugar ?? null
}

/** Las categorías que ya usó van primero (la más reciente de primera); el resto queda en su orden. */
export function ordenarPorUso<T extends { valor: string }>(categorias: T[], lista: GastoReciente[]): T[] {
  const orden = [...new Set(lista.map(g => g.categoria))]
  const usadas = orden.map(v => categorias.find(c => c.valor === v)).filter((c): c is T => !!c)
  return [...usadas, ...categorias.filter(c => !orden.includes(c.valor))]
}

export function leerRecientes(): GastoReciente[] {
  try {
    const datos: unknown = JSON.parse(localStorage.getItem(claveGastos()) ?? '[]')
    if (!Array.isArray(datos)) return []
    return datos.filter((g): g is GastoReciente =>
      !!g && typeof g.categoria === 'string' && typeof g.monto === 'number' && g.monto > 0
      && LUGARES.includes(g.lugar) && typeof g.concepto === 'string').slice(0, MAX_RECIENTES)
  } catch {
    return []
  }
}

export function recordarGasto(g: GastoReciente) {
  try { localStorage.setItem(claveGastos(), JSON.stringify(agregarReciente(leerRecientes(), g))) } catch { /* sin almacenamiento: no pasa nada */ }
}
