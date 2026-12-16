/**
 * Entrar a la caja con la cuenta de Antigravity (correo y contraseña, o Google si la enlazó allá; y el código si tiene
 * verificación en dos pasos).
 * El celular habla directo con la API de Antigravity: la contraseña no pasa por el servidor de la caja ni se guarda.
 * Lo único que se guarda es el acceso a la caja que Antigravity entrega.
 */

export type Pedir = (url: string, opciones: RequestInit) => Promise<Response>

export type Ingreso =
  | { paso: 'listo'; token: string }
  | { paso: 'codigo'; token2fa: string }

export type Donde = { antigravity: string; caja: string; pedir?: Pedir }

export class ErrorDeCuenta extends Error {}

const SIN_SENAL = 'Sin conexión. Necesitas señal para entrar.'

async function enviar(d: Donde, url: string, opciones: RequestInit): Promise<{ estado: number; cuerpo: Record<string, unknown> }> {
  const pedir = d.pedir ?? ((u: string, o: RequestInit) => fetch(u, o))
  let r: Response
  try {
    r = await pedir(url, opciones)
  } catch {
    throw new ErrorDeCuenta(SIN_SENAL)
  }
  let cuerpo: Record<string, unknown> = {}
  try { cuerpo = await r.json() } catch { /* sin cuerpo */ }
  return { estado: r.status, cuerpo }
}

function mensaje(cuerpo: Record<string, unknown>, porDefecto: string): string {
  const errores = cuerpo.errors as { msg?: string }[] | undefined
  if (typeof cuerpo.error === 'string') return cuerpo.error
  return errores?.[0]?.msg ?? porDefecto
}

const json = (datos: unknown): RequestInit => ({
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos),
})

/** Con la sesión del panel se pide el acceso a la caja y se comprueba que la caja lo reciba antes de guardarlo. */
async function accesoALaCaja(d: Donde, tokenPanel: string): Promise<string> {
  const acceso = await enviar(d, d.antigravity + '/caja/token', { method: 'POST', headers: { Authorization: 'Bearer ' + tokenPanel } })
  const token = acceso.cuerpo.token
  if (acceso.estado !== 200 || typeof token !== 'string') {
    throw new ErrorDeCuenta(mensaje(acceso.cuerpo, 'Antigravity no pudo abrir la caja. Intenta de nuevo.'))
  }
  const prueba = await enviar(d, d.caja + '/api/estado', { method: 'GET', headers: { Authorization: 'Bearer ' + token } })
  if (prueba.estado === 401) {
    throw new ErrorDeCuenta('Tu cuenta está bien, pero esta caja no aceptó el acceso: la clave CAJA_JWT_SECRET de los dos servidores no coincide.')
  }
  if (prueba.estado >= 400) throw new ErrorDeCuenta(mensaje(prueba.cuerpo, 'La caja no respondió. Intenta de nuevo.'))
  return token
}

export async function entrarConCuenta(d: Donde, correo: string, clave: string): Promise<Ingreso> {
  const r = await enviar(d, d.antigravity + '/auth/login', json({ email: correo.trim(), password: clave }))
  if (r.cuerpo.requiere_2fa && typeof r.cuerpo.token_2fa === 'string') return { paso: 'codigo', token2fa: r.cuerpo.token_2fa }
  if (r.estado !== 200 || typeof r.cuerpo.token !== 'string') throw new ErrorDeCuenta(mensaje(r.cuerpo, 'No se pudo entrar.'))
  return { paso: 'listo', token: await accesoALaCaja(d, r.cuerpo.token) }
}

/** El ID de la app en Google, si Antigravity lo tiene configurado. Sin él (o sin señal) no sale el botón. */
export async function idDeGoogle(d: Donde): Promise<string | null> {
  try {
    const r = await enviar(d, d.antigravity + '/auth/google/config', { method: 'GET' })
    return r.estado === 200 && typeof r.cuerpo.client_id === 'string' ? r.cuerpo.client_id : null
  } catch {
    return null
  }
}

/** Con la credencial que entrega el botón de Google. Solo abre cuentas que ya la enlazaron en Antigravity. */
export async function entrarConGoogle(d: Donde, credencial: string): Promise<Ingreso> {
  const r = await enviar(d, d.antigravity + '/auth/google', json({ credential: credencial }))
  if (r.cuerpo.requiere_2fa && typeof r.cuerpo.token_2fa === 'string') return { paso: 'codigo', token2fa: r.cuerpo.token_2fa }
  if (r.estado !== 200 || typeof r.cuerpo.token !== 'string') throw new ErrorDeCuenta(mensaje(r.cuerpo, 'No se pudo entrar con Google.'))
  return { paso: 'listo', token: await accesoALaCaja(d, r.cuerpo.token) }
}

export async function confirmarCodigo(d: Donde, token2fa: string, codigo: string): Promise<string> {
  const r = await enviar(d, d.antigravity + '/auth/login/2fa', json({ token_2fa: token2fa, codigo: codigo.trim() }))
  if (r.estado !== 200 || typeof r.cuerpo.token !== 'string') throw new ErrorDeCuenta(mensaje(r.cuerpo, 'Código incorrecto.'))
  return accesoALaCaja(d, r.cuerpo.token)
}
