import { sesion } from './api'

/**
 * Entrar a la caja desde Antigravity: la plataforma abre esta app con `#token=<jwt>` en la dirección
 * (en el fragmento, no en el query, para que no viaje al servidor ni quede en logs).
 * Solo se aceptan caracteres de un JWT (tres partes en base64url).
 */
export function leerTokenDelHash(hash: string): string | null {
  const m = /^#(?:[^#]*&)?token=([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)(?:&.*)?$/.exec(hash)
  return m ? m[1] : null
}

/** Dónde queda guardado en el celular el código del negocio de un trabajador. */
export const CODIGO_NEGOCIO = 'gz_codigo_negocio'
/** Cómo entra este celular: con «pin» se abre de una el teclado del PIN (celular de un trabajador). */
export const ENTRA_CON = 'gz_entra_con'

/**
 * El enlace que el dueño le pasa a sus trabajadores trae el código del negocio (`#negocio=2`): así solo escriben su PIN.
 * Solo se aceptan números.
 */
export function leerNegocioDelHash(hash: string): number | null {
  const m = /^#(?:[^#]*&)?negocio=(\d{1,9})(?:&.*)?$/.exec(hash)
  const n = m ? Number(m[1]) : 0
  return n > 0 ? n : null
}

/** El enlace para que un trabajador entre solo con su PIN. */
export function enlaceDeTrabajadores(origen: string, negocio: number): string {
  return `${origen}/#negocio=${negocio}`
}

/** Guarda lo que trae la dirección (token del dueño o código del negocio de un trabajador) y la limpia. */
export function adoptarTokenDeLaUrl() {
  const token = leerTokenDelHash(window.location.hash)
  const negocio = token ? null : leerNegocioDelHash(window.location.hash)
  if (!token && !negocio) return
  if (token) sesion.guardar(token)
  else if (negocio) {
    try {
      localStorage.setItem(CODIGO_NEGOCIO, String(negocio))
      localStorage.setItem(ENTRA_CON, 'pin')
    } catch { /* modo privado */ }
  }
  try { history.replaceState(null, '', window.location.pathname + window.location.search) } catch { /* sin history */ }
}
