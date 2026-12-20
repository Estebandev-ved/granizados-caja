import { api, ApiError, negocioDelToken, sesion } from './api'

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

/** Un mensaje para la pantalla de entrada (por ejemplo, que un enlace ya no sirve). Se lee una vez. */
export const MENSAJE_ENTRADA = 'gz_msj_entrada'

/** El enlace personal de un trabajador trae un código firmado (`#acceso=…`): son cinco partes con puntos. */
export function leerInvitacionDelHash(hash: string): string | null {
  const m = /^#(?:[^#]*&)?acceso=(\d{1,9}\.\d{1,9}\.\d{1,12}\.[0-9a-f]{6,16}\.[A-Za-z0-9_-]{20,60})(?:&.*)?$/.exec(hash)
  return m ? m[1] : null
}

export function enlaceDeAcceso(origen: string, codigo: string): string {
  return `${origen}/#acceso=${codigo}`
}

/**
 * Si la dirección trae el enlace personal de un trabajador, lo cambia por su sesión: queda adentro de SU negocio sin
 * escribir nada, y el celular recuerda ese negocio. Sin señal se deja la dirección para reintentar al abrir otra vez.
 */
export async function canjearInvitacionDeLaUrl() {
  const codigo = leerInvitacionDelHash(window.location.hash)
  if (!codigo) return
  const limpiar = () => { try { history.replaceState(null, '', window.location.pathname + window.location.search) } catch { /* sin history */ } }
  try {
    const { token } = await api.canjearInvitacion(codigo)
    sesion.guardar(token)
    recordarNegocio(token)
    try { localStorage.setItem(ENTRA_CON, 'pin') } catch { /* modo privado */ }
    limpiar()
  } catch (e) {
    if (!(e instanceof ApiError)) return
    try {
      sessionStorage.setItem(MENSAJE_ENTRADA, e.message)
      localStorage.setItem(ENTRA_CON, 'pin')
    } catch { /* modo privado */ }
    limpiar()
  }
}

/** El enlace para que un trabajador entre solo con su PIN. */
export function enlaceDeTrabajadores(origen: string, negocio: number): string {
  return `${origen}/#negocio=${negocio}`
}

/**
 * Este celular es de un negocio: lo que dice su sesión se queda guardado, para que cuando un trabajador escriba su PIN
 * entre a ESE negocio y no al principal. El negocio principal (1) no lleva código.
 */
export function recordarNegocio(token: string | null) {
  const n = negocioDelToken(token)
  if (n === null) return
  try {
    if (n !== 1) localStorage.setItem(CODIGO_NEGOCIO, String(n))
    else localStorage.removeItem(CODIGO_NEGOCIO)
  } catch { /* modo privado */ }
}

/** Guarda lo que trae la dirección (token del dueño o código del negocio de un trabajador) y la limpia. */
export function adoptarTokenDeLaUrl() {
  // Una sesión que ya estaba abierta (de antes de este cambio) también deja el negocio recordado
  recordarNegocio(sesion.token)
  const token = leerTokenDelHash(window.location.hash)
  const negocio = token ? null : leerNegocioDelHash(window.location.hash)
  if (!token && !negocio) return
  if (token) { sesion.guardar(token); recordarNegocio(token) }
  else if (negocio) {
    try {
      localStorage.setItem(CODIGO_NEGOCIO, String(negocio))
      localStorage.setItem(ENTRA_CON, 'pin')
    } catch { /* modo privado */ }
  }
  try { history.replaceState(null, '', window.location.pathname + window.location.search) } catch { /* sin history */ }
}
