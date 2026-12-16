import { describe, expect, it } from 'vitest'
import { confirmarCodigo, entrarConCuenta, entrarConGoogle, idDeGoogle, type Pedir } from './cuenta'

/** Servidores de mentira: cada ruta responde lo que se le diga, y se anota lo que se pidió. */
function servidores(rutas: Record<string, [number, unknown]>) {
  const pedidos: { url: string; opciones: RequestInit }[] = []
  const pedir: Pedir = async (url, opciones) => {
    pedidos.push({ url, opciones })
    const [estado, cuerpo] = rutas[url] ?? [404, {}]
    return new Response(JSON.stringify(cuerpo), { status: estado })
  }
  return { d: { antigravity: 'https://api.test/api', caja: 'https://caja.test', pedir }, pedidos }
}

const BIEN: Record<string, [number, unknown]> = {
  'https://api.test/api/auth/login': [200, { token: 'panel' }],
  'https://api.test/api/caja/token': [200, { token: 'de-la-caja' }],
  'https://caja.test/api/estado': [200, {}],
}

describe('entrar con la cuenta de Antigravity', () => {
  it('con correo y contraseña entrega el acceso a la caja, no la sesión del panel', async () => {
    const { d, pedidos } = servidores(BIEN)
    expect(await entrarConCuenta(d, ' yo@correo.co ', 'clave')).toEqual({ paso: 'listo', token: 'de-la-caja' })
    expect(JSON.parse(pedidos[0].opciones.body as string)).toEqual({ email: 'yo@correo.co', password: 'clave' })
    expect(pedidos[1].opciones.headers).toEqual({ Authorization: 'Bearer panel' })
    // La contraseña nunca va al servidor de la caja
    expect(pedidos.filter(p => p.url.startsWith('https://caja.test')).every(p => !p.opciones.body)).toBe(true)
  })

  it('con verificación en dos pasos pide el código y después entra', async () => {
    const { d } = servidores({
      ...BIEN,
      'https://api.test/api/auth/login': [200, { requiere_2fa: true, token_2fa: 'paso-dos' }],
      'https://api.test/api/auth/login/2fa': [200, { token: 'panel' }],
    })
    expect(await entrarConCuenta(d, 'yo@correo.co', 'clave')).toEqual({ paso: 'codigo', token2fa: 'paso-dos' })
    expect(await confirmarCodigo(d, 'paso-dos', '123456')).toBe('de-la-caja')
  })

  it('muestra el motivo que da Antigravity', async () => {
    const mala = servidores({ 'https://api.test/api/auth/login': [401, { error: 'Credenciales incorrectas' }] })
    await expect(entrarConCuenta(mala.d, 'yo@correo.co', 'x')).rejects.toThrow('Credenciales incorrectas')
    const sinPlan = servidores({ ...BIEN, 'https://api.test/api/caja/token': [403, { error: 'Tu plan no incluye la caja.' }] })
    await expect(entrarConCuenta(sinPlan.d, 'yo@correo.co', 'x')).rejects.toThrow('Tu plan no incluye la caja.')
  })

  it('si la caja rechaza el acceso lo dice, en vez de volver a la entrada sin explicar', async () => {
    const { d } = servidores({ ...BIEN, 'https://caja.test/api/estado': [401, {}] })
    await expect(entrarConCuenta(d, 'yo@correo.co', 'x')).rejects.toThrow('no coincide')
  })

  it('sin señal avisa', async () => {
    const d = { antigravity: 'https://api.test/api', caja: '', pedir: async () => { throw new TypeError('red') } }
    await expect(entrarConCuenta(d, 'yo@correo.co', 'x')).rejects.toThrow('Sin conexión')
  })
})

describe('entrar con Google', () => {
  it('manda la credencial a Antigravity y entrega el acceso a la caja', async () => {
    const { d, pedidos } = servidores({ ...BIEN, 'https://api.test/api/auth/google': [200, { token: 'panel' }] })
    expect(await entrarConGoogle(d, 'de-google')).toEqual({ paso: 'listo', token: 'de-la-caja' })
    expect(JSON.parse(pedidos[0].opciones.body as string)).toEqual({ credential: 'de-google' })
  })

  it('si la cuenta no está enlazada dice cómo enlazarla', async () => {
    const { d } = servidores({ 'https://api.test/api/auth/google': [404, { error: 'Enlázala en Ajustes → Seguridad.' }] })
    await expect(entrarConGoogle(d, 'x')).rejects.toThrow('Enlázala')
  })

  it('sin configurar o sin señal no ofrece el botón', async () => {
    const con = servidores({ 'https://api.test/api/auth/google/config': [200, { client_id: 'id-app' }] })
    expect(await idDeGoogle(con.d)).toBe('id-app')
    const sin = servidores({ 'https://api.test/api/auth/google/config': [200, { client_id: null }] })
    expect(await idDeGoogle(sin.d)).toBeNull()
    expect(await idDeGoogle(servidores({}).d)).toBeNull()
  })
})
