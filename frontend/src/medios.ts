/**
 * Otros medios de pago además de Nequi y efectivo (Daviplata, Bancolombia, tarjeta…). La plata entra a la cuenta del
 * negocio igual que Nequi: el servidor lo anota como NEQUI y guarda el nombre aparte (`venta.medio`) para mostrarlo.
 * Cada negocio escoge los que usa (`Perfil.medios`, hasta `MAX_MEDIOS`).
 */
export interface InfoMedio {
  nombre: string
  /** Color del distintivo (sin logos oficiales: es un sello con la sigla o un dibujo). */
  color: string
  texto: string
  sigla?: string
  /** Si lleva dibujo en vez de sigla: nombre en `Icono`. */
  icono?: string
}

export const MAX_MEDIOS = 6
export const MAX_NOMBRE_MEDIO = 20

export const CATALOGO_MEDIOS: InfoMedio[] = [
  { nombre: 'Daviplata', color: '#ed1c27', texto: '#ffffff', sigla: 'D' },
  { nombre: 'Bancolombia', color: '#fdda24', texto: '#1a1a1a', sigla: 'B' },
  { nombre: 'Davivienda', color: '#e30613', texto: '#ffffff', sigla: 'D' },
  { nombre: 'Nu', color: '#820ad1', texto: '#ffffff', sigla: 'Nu' },
  { nombre: 'Bre-B', color: '#00897b', texto: '#ffffff', sigla: 'B' },
  { nombre: 'Tarjeta', color: '#37474f', texto: '#ffffff', icono: 'tarjeta' },
  { nombre: 'Transferencia', color: '#455a64', texto: '#ffffff', icono: 'banco' },
]

const OTROS = ['#6a3ab2', '#00796b', '#c2185b', '#1565c0', '#8d6708', '#6d4c41']

const clave = (n: string) => n.trim().toLowerCase()

/** Cómo se ve un medio: el del catálogo si el nombre coincide; si no, un sello con la inicial y un color que no cambia. */
export function infoMedio(nombre: string): InfoMedio {
  const hallado = CATALOGO_MEDIOS.find(m => clave(m.nombre) === clave(nombre))
  if (hallado) return hallado
  const n = nombre.trim()
  let h = 0
  for (const c of clave(n)) h = (h * 31 + c.charCodeAt(0)) % OTROS.length
  return { nombre: n, color: OTROS[h], texto: '#ffffff', sigla: (n[0] ?? '?').toUpperCase() }
}

/** Lo que llega del perfil o de un campo de texto → lista limpia: sin repetidos, sin «Nequi» ni «Efectivo» (ya están) y con tope. */
export function limpiarMedios(v: unknown): string[] {
  if (!Array.isArray(v)) return []
  const vistos = new Set<string>(['nequi', 'efectivo'])
  const lista: string[] = []
  for (const x of v) {
    if (typeof x !== 'string') continue
    const n = x.trim().replace(/\s+/g, ' ').slice(0, MAX_NOMBRE_MEDIO)
    if (!n || vistos.has(clave(n))) continue
    vistos.add(clave(n))
    lista.push(infoMedio(n).nombre)
    if (lista.length >= MAX_MEDIOS) break
  }
  return lista
}

/** Prende o apaga un medio: el catálogo y los propios comparten la misma lista. */
export function alternarMedio(lista: string[], nombre: string): string[] {
  const k = clave(nombre)
  return lista.some(m => clave(m) === k) ? lista.filter(m => clave(m) !== k) : limpiarMedios([...lista, nombre])
}
