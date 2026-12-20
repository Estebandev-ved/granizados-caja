import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { api, ApiError, BASE, negocioDelToken, sesion, type Acceso } from '../api'
import { IconoFaceId, type ModoFaceId } from '../componentes/IconoFaceId'
import { Marca } from '../componentes/Marca'
import { Personaje } from '../componentes/Personaje'
import { Recorrido } from '../componentes/Recorrido'
import { confirmarCodigo, entrarConCuenta, entrarConGoogle, idDeGoogle, type Ingreso } from '../cuenta'
import { BotonGoogle } from '../componentes/BotonGoogle'
import { activarFaceId, entrarConFaceId, esCancelacion, faceIdActivado, olvidarFaceId, soportaFaceId } from '../faceid'
import { vibrar } from '../formato'
import { CODIGO_NEGOCIO, ENTRA_CON, MENSAJE_ENTRADA, recordarNegocio } from '../accesoExterno'

const LARGO_MAX = 8
const NO_PREGUNTAR = 'gz_faceid_no'
const BIENVENIDA = 'gz_bienvenida'
const ACCESO = 'gz_acceso'
/** En un celular donde entra un trabajador se abre de una el teclado del PIN. */
/** El código del negocio de un trabajador: se escribe una vez y queda en ese celular. */

type Paso = 'faceid' | 'cuenta' | 'pin' | 'ofrecer'

function leer(clave: string): string | null {
  try { return localStorage.getItem(clave) } catch { return null }
}

/** Lo último que dijo el servidor, para no esperar la respuesta (ni depender de la señal) al abrir. */
function accesoGuardado(): Acceso | null {
  try { return JSON.parse(leer(ACCESO) ?? 'null') } catch { return null }
}

export function Login({ onEntrar }: { onEntrar: () => void }) {
  const [acceso, setAcceso] = useState<Acceso | null>(accesoGuardado)
  const [paso, setPaso] = useState<Paso>(() =>
    faceIdActivado() ? 'faceid' : accesoGuardado()?.antigravity && leer(ENTRA_CON) !== 'pin' ? 'cuenta' : 'pin')
  const conCuenta = !!acceso?.antigravity
  // Si ya tocó algo, la respuesta del servidor no le cambia la pantalla debajo del dedo
  const escogio = useRef(false)
  const [modo, setModo] = useState<ModoFaceId>('quieto')
  const [mensaje, setMensaje] = useState(() => {
    try {
      const m = sessionStorage.getItem(MENSAJE_ENTRADA) ?? ''
      sessionStorage.removeItem(MENSAJE_ENTRADA)
      return m
    } catch { return '' }
  })
  const intentoAutomatico = useRef(false)
  const [recorrido, setRecorrido] = useState(false)
  // La bienvenida sale solo la primera vez que se abre la app en este celular
  const [primeraVez] = useState(() => { try { return localStorage.getItem(BIENVENIDA) !== '1' } catch { return false } })

  useEffect(() => {
    let vivo = true
    api.acceso().then(a => {
      if (!vivo) return
      try { localStorage.setItem(ACCESO, JSON.stringify(a)) } catch { /* modo privado */ }
      setAcceso(a)
      if (a.antigravity && !escogio.current && leer(ENTRA_CON) !== 'pin') setPaso(p => (p === 'pin' ? 'cuenta' : p))
    }).catch(() => { /* sin señal o servidor sin actualizar: queda lo que había */ })
    return () => { vivo = false }
  }, [])

  const ir = (a: Paso) => { escogio.current = true; setPaso(a); setMensaje(''); setModo('quieto') }

  /** Muestra el chulo un momento y entra, como en el iPhone. */
  const exito = useCallback((token: string) => {
    sesion.guardar(token)
    try { localStorage.setItem(BIENVENIDA, '1') } catch { /* modo privado */ }
    setModo('ok')
    setMensaje('¡Listo!')
    setTimeout(onEntrar, 750)
  }, [onEntrar])

  const conFaceId = useCallback(async (automatico = false) => {
    setModo('escaneando')
    setMensaje('Mirando…')
    try {
      exito(await entrarConFaceId())
    } catch (e) {
      if (esCancelacion(e)) {
        setModo('quieto')
        setMensaje(automatico ? 'Toca para entrar con Face ID' : 'Cancelado')
        return
      }
      if (e instanceof ApiError && e.status === 404) {
        // Quitaron el Face ID desde Ajustes: toca con PIN
        olvidarFaceId()
        const cuenta = !!accesoGuardado()?.antigravity
        setPaso(cuenta ? 'cuenta' : 'pin')
        setMensaje(cuenta ? '' : 'Face ID ya no está activo. Entra con el PIN.')
        return
      }
      vibrar()
      setModo('error')
      setMensaje(e instanceof ApiError ? e.message : 'No se pudo. Revisa la señal.')
      setTimeout(() => setModo('quieto'), 900)
    }
  }, [exito])

  // Al abrir la app intenta Face ID solo. Si iOS pide un toque primero, queda el botón.
  useEffect(() => {
    if (paso !== 'faceid' || intentoAutomatico.current) return
    intentoAutomatico.current = true
    void conFaceId(true)
  }, [paso, conFaceId])

  /** Ya con sesión: ofrece Face ID si este celular puede y si el Face ID sirve para este negocio. */
  const alEntrar = async (token: string, via: 'pin' | 'cuenta') => {
    sesion.guardar(token)
    try {
      localStorage.setItem(BIENVENIDA, '1')
      // El dueño entra con su cuenta; un celular donde entra un trabajador se queda en el PIN
      if (via === 'cuenta') {
        localStorage.removeItem(ENTRA_CON)
        // Este celular es de un negocio que no es el principal: sus trabajadores entran a ESE negocio con solo su PIN
        recordarNegocio(token)
      } else if (sesion.esTrabajador) localStorage.setItem(ENTRA_CON, 'pin')
    } catch { /* modo privado */ }
    // El Face ID entra siempre al negocio principal: a los demás no se les ofrece
    if (via === 'cuenta' && negocioDelToken(token) !== acceso?.negocioFaceId) { onEntrar(); return }
    if (sesion.esTrabajador) { onEntrar(); return }
    let noPreguntar = false
    try { noPreguntar = localStorage.getItem(NO_PREGUNTAR) === '1' } catch { /* modo privado */ }
    if (!faceIdActivado() && !noPreguntar && await soportaFaceId()) {
      setPaso('ofrecer')
      setModo('quieto')
      setMensaje('')
      return
    }
    onEntrar()
  }

  const activar = async () => {
    setModo('escaneando')
    try {
      await activarFaceId()
      setModo('ok')
      setMensaje('Face ID activado')
      setTimeout(onEntrar, 900)
    } catch (e) {
      setModo(esCancelacion(e) ? 'quieto' : 'error')
      setMensaje(esCancelacion(e) ? 'Cancelado. Puedes activarlo después en Ajustes.' : 'No se pudo activar. Intenta desde Ajustes.')
      if (!esCancelacion(e)) setTimeout(() => setModo('quieto'), 900)
    }
  }

  const ahoraNo = () => {
    try { localStorage.setItem(NO_PREGUNTAR, '1') } catch { /* modo privado */ }
    onEntrar()
  }

  return (
    <div className="login">
      <Marca />
      {primeraVez && <Personaje nombre="bienvenida" />}

      {paso === 'faceid' && (
        <>
          <button className={'faceid-boton' + (modo === 'quieto' ? ' espera' : '')} onClick={() => void conFaceId()}
                  disabled={modo === 'escaneando' || modo === 'ok'} aria-label="Entrar con Face ID">
            <IconoFaceId modo={modo} />
          </button>
          <p className="login-msj">{mensaje || 'Toca para entrar con Face ID'}</p>
          <button className="link" onClick={() => ir(conCuenta ? 'cuenta' : 'pin')}>{conCuenta ? 'Entrar con mi cuenta' : 'Usar PIN'}</button>
          {conCuenta && <button className="link" onClick={() => ir('pin')}>Soy trabajador, tengo PIN</button>}
        </>
      )}

      {paso === 'cuenta' && acceso && (
        <>
          <FormularioCuenta antigravity={acceso.antigravity} onEntrar={t => alEntrar(t, 'cuenta')}
                            onEscribir={() => { escogio.current = true }} />
          <button className="link" onClick={() => ir('pin')}>Soy trabajador, tengo PIN</button>
          {faceIdActivado() && <button className="link" onClick={() => { ir('faceid'); void conFaceId() }}>Usar Face ID</button>}
        </>
      )}

      {paso === 'pin' && (
        <>
          <TecladoPin mensajeInicial={mensaje} onEntrar={t => { escogio.current = true; return alEntrar(t, 'pin') }}
                      onFaceId={faceIdActivado() ? () => { setPaso('faceid'); void conFaceId() } : undefined} />
          {conCuenta && <button className="link" onClick={() => ir('cuenta')}>Soy el dueño: entrar con mi cuenta</button>}
        </>
      )}

      {(paso === 'pin' || paso === 'faceid' || paso === 'cuenta') && (
        <button className="link login-recorrido" onClick={() => setRecorrido(true)}>¿Primera vez? Mira cómo funciona</button>
      )}
      <Recorrido abierto={recorrido} onCerrar={() => setRecorrido(false)} />

      {paso === 'ofrecer' && (
        <>
          <IconoFaceId modo={modo} />
          <h2 className="login-titulo">¿Entrar con Face ID?</h2>
          <p className="login-msj">{mensaje || 'La próxima vez entras con la cara, sin escribir nada.'}</p>
          <div className="login-acciones">
            <button className="big primario" onClick={activar} disabled={modo === 'escaneando' || modo === 'ok'}>Activar Face ID</button>
            <button className="link" onClick={ahoraNo}>Ahora no</button>
          </div>
        </>
      )}
    </div>
  )
}

/** Correo y contraseña de Antigravity; si la cuenta tiene verificación en dos pasos, pide después el código. */
function FormularioCuenta({ antigravity, onEntrar, onEscribir }: {
  antigravity: string
  onEntrar: (token: string) => Promise<void>
  onEscribir: () => void
}) {
  const [correo, setCorreo] = useState('')
  const [clave, setClave] = useState('')
  const [codigo, setCodigo] = useState('')
  const [token2fa, setToken2fa] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [cargando, setCargando] = useState(false)
  const [googleId, setGoogleId] = useState<string | null>(null)
  useEffect(() => { void idDeGoogle({ antigravity, caja: BASE }).then(setGoogleId) }, [antigravity])

  const intentar = async (accion: () => Promise<Ingreso>) => {
    if (cargando) return
    setCargando(true)
    setMensaje('')
    try {
      const r = await accion()
      if (r.paso === 'listo') await onEntrar(r.token)
      else setToken2fa(r.token2fa)
    } catch (err) {
      vibrar()
      setCodigo('')
      setMensaje(err instanceof Error ? err.message : 'No se pudo entrar.')
    } finally {
      setCargando(false)
    }
  }

  const donde = { antigravity, caja: BASE }
  const entrar = (e: FormEvent) => {
    e.preventDefault()
    void intentar(async () => token2fa
      ? { paso: 'listo', token: await confirmarCodigo(donde, token2fa, codigo) }
      : entrarConCuenta(donde, correo, clave))
  }

  return (
    <form className="login-cuenta" onSubmit={entrar} onChange={onEscribir}>
      <p className="login-msj">{token2fa ? 'Escribe el código de tu app autenticadora' : 'Entra con tu cuenta de Antigravity'}</p>
      {token2fa ? (
        <div className="campo">
          <label htmlFor="codigo">Código</label>
          <input id="codigo" value={codigo} onChange={e => setCodigo(e.target.value)} autoComplete="one-time-code"
                 autoFocus required minLength={6} maxLength={12} />
          <small>Si no tienes el celular, usa un código de respaldo.</small>
        </div>
      ) : (
        <>
          <div className="campo">
            <label htmlFor="correo">Correo</label>
            <input id="correo" type="email" value={correo} onChange={e => setCorreo(e.target.value)}
                   autoComplete="username" autoCapitalize="none" required />
          </div>
          <div className="campo">
            <label htmlFor="clave">Contraseña</label>
            <input id="clave" type="password" value={clave} onChange={e => setClave(e.target.value)}
                   autoComplete="current-password" required />
          </div>
        </>
      )}
      {mensaje && <p className="login-error" role="alert">{mensaje}</p>}
      <button className="big primario" disabled={cargando}>{cargando ? 'Entrando…' : 'Entrar'}</button>
      {token2fa && <button type="button" className="link" onClick={() => { setToken2fa(''); setClave(''); setMensaje('') }}>Volver</button>}
      {googleId && !token2fa && (
        <BotonGoogle clientId={googleId} onCredencial={c => { onEscribir(); void intentar(() => entrarConGoogle(donde, c)) }} />
      )}
    </form>
  )
}

function TecladoPin({ mensajeInicial, onEntrar, onFaceId }: {
  mensajeInicial: string
  onEntrar: (token: string) => Promise<void>
  onFaceId?: () => void
}) {
  const [pin, setPin] = useState('')
  const [mensaje, setMensaje] = useState(mensajeInicial || 'Escribe tu PIN y dale ✓')
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState(false)
  const [codigo, setCodigo] = useState(() => leer(CODIGO_NEGOCIO) ?? '')
  const [conCodigo, setConCodigo] = useState(() => !!leer(CODIGO_NEGOCIO))
  // Un celular que ya sabe su negocio (por el enlace o porque ahí entró el dueño) no se puede pasar a otro por error
  const [fijo] = useState(() => !!leer(CODIGO_NEGOCIO))

  const entrar = async () => {
    if (!pin || cargando) return
    setCargando(true)
    try {
      const negocio = conCodigo && /^\d{1,9}$/.test(codigo.trim()) ? Number(codigo.trim()) : undefined
      const { token } = await api.login(pin, negocio)
      try {
        if (negocio) localStorage.setItem(CODIGO_NEGOCIO, String(negocio))
        else localStorage.removeItem(CODIGO_NEGOCIO)
      } catch { /* modo privado */ }
      await onEntrar(token)
    } catch (e) {
      vibrar()
      setPin('')
      setError(true)
      setTimeout(() => setError(false), 450)
      if (!(e instanceof ApiError)) setMensaje('Sin conexión. Necesitas señal para entrar.')
      else if (e.status === 401 && !conCodigo) setMensaje('PIN incorrecto. Si trabajas en el negocio de otra persona, toca «Tengo un código de negocio».')
      else setMensaje(e.message)
    } finally {
      setCargando(false)
    }
  }

  const tecla = (t: string) => setPin(p => (p.length < LARGO_MAX ? p + t : p))

  // En un computador el PIN se escribe con el teclado: números, Borrar y Enter
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return
      if (/^\d$/.test(e.key)) tecla(e.key)
      else if (e.key === 'Backspace') setPin(p => p.slice(0, -1))
      else if (e.key === 'Enter') void entrar()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', alTeclear)
    return () => window.removeEventListener('keydown', alTeclear)
  })

  return (
    <>
      <p className="login-msj">{cargando ? 'Entrando…' : mensaje}</p>
      {fijo && <p className="login-msj">Negocio {codigo}</p>}
      {conCodigo && !fijo && (
        <input className="campo-codigo" inputMode="numeric" pattern="[0-9]*" maxLength={9} placeholder="Código del negocio"
               aria-label="Código del negocio" value={codigo} onChange={e => setCodigo(e.target.value.replace(/\D/g, ''))} />
      )}
      <div className={'puntos' + (error ? ' error' : '')} aria-label={`${pin.length} dígitos`}>
        {Array.from({ length: Math.max(4, pin.length) }, (_, i) => <i key={i} className={i < pin.length ? 'lleno' : ''} />)}
      </div>
      <div className="teclado">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(n => <button key={n} onClick={() => tecla(n)}>{n}</button>)}
        {onFaceId
          ? <button aria-label="Entrar con Face ID" className="tecla-faceid" onClick={onFaceId}><IconoFaceId modo="quieto" tamano={34} /></button>
          : <button aria-label="Borrar" onClick={() => setPin(p => p.slice(0, -1))}>⌫</button>}
        <button onClick={() => tecla('0')}>0</button>
        <button aria-label="Entrar" className="tecla-ok" onClick={entrar} disabled={!pin || cargando}>✓</button>
      </div>
      {onFaceId && <button className="link" onClick={() => setPin(p => p.slice(0, -1))}>Borrar</button>}
      {!fijo && (
        <button className="link" onClick={() => { setConCodigo(c => !c); if (conCodigo) setCodigo('') }}>
          {conCodigo ? 'No tengo código de negocio' : 'Tengo un código de negocio'}
        </button>
      )}
    </>
  )
}
