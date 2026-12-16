/**
 * Colores propios de un negocio: un color principal (botones y acentos) y, si quiere, un fondo suave para el modo claro.
 * Así cada cliente pone los colores de su marca sin que haya que tocar el código. Los tonos que faltan (más oscuro,
 * más claro) salen del principal con `color-mix`.
 */
const HEX = /^#[0-9a-f]{6}$/i

function luz(hex: string): number {
  const canal = (i: number) => {
    const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * canal(0) + 0.7152 * canal(1) + 0.0722 * canal(2)
}

/** Qué tan legible es el texto blanco sobre ese color (WCAG): 3 ya sirve para botones grandes. */
export const contrasteConBlanco = (hex: string) => 1.05 / (luz(hex) + 0.05)

export const esHex = (h: unknown): h is string => typeof h === 'string' && HEX.test(h)

/** El color principal sirve si el texto blanco se lee encima; si no, no se aplica. */
export const marcaValida = (h: unknown): string | undefined => (esHex(h) && contrasteConBlanco(h) >= 3 ? h.toLowerCase() : undefined)

/** El fondo tiene que ser claro: el texto de la app es oscuro encima. */
export const fondoValido = (h: unknown): string | undefined => (esHex(h) && luz(h) >= 0.5 ? h.toLowerCase() : undefined)

/** Fondos suaves para escoger con un toque. */
export const FONDOS = [
  { nombre: 'Marfil', hex: '#f2eee2' },
  { nombre: 'Durazno', hex: '#f3e4d1' },
  { nombre: 'Rosa', hex: '#ebd8dc' },
  { nombre: 'Mantequilla', hex: '#ffe8a6' },
  { nombre: 'Bruma', hex: '#bbd1d8' },
] as const

/** Paletas completas, listas para usar. */
export const PALETAS = [
  { nombre: 'Espresso y marfil', marca: '#41140e', fondo: '#f2eee2' },
  { nombre: 'Espresso y rosa', marca: '#41140e', fondo: '#ebd8dc' },
  { nombre: 'Espresso y durazno', marca: '#41140e', fondo: '#f3e4d1' },
] as const

const VARIABLES = ['--marca', '--marca-fuerte', '--marca-clara', '--fondo']

/** Pone los colores propios en la página. Devuelve cómo quitarlos (al salir de la sesión vuelve el rojo de la plataforma). */
export function aplicarPaleta(raiz: HTMLElement, p: { marca?: string; fondo?: string }): () => void {
  if (p.marca) {
    raiz.dataset.color = 'propio'
    raiz.style.setProperty('--marca', p.marca)
    raiz.style.setProperty('--marca-fuerte', `color-mix(in srgb, ${p.marca} 80%, #000)`)
    raiz.style.setProperty('--marca-clara', `color-mix(in srgb, ${p.marca} 45%, #fff)`)
  }
  if (p.fondo) {
    raiz.dataset.fondo = 'propio'
    raiz.style.setProperty('--fondo', p.fondo)
  }
  return () => {
    if (raiz.dataset.color === 'propio') delete raiz.dataset.color
    delete raiz.dataset.fondo
    VARIABLES.forEach(v => raiz.style.removeProperty(v))
  }
}
