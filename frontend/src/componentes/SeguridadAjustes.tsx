import { useEffect, useState } from 'react'
import { api, sesion } from '../api'
import { enlaceDeTrabajadores } from '../accesoExterno'

/** El número que un trabajador escribe al entrar al celular del negocio, junto con su PIN. */
export function CodigoNegocio() {
  const [codigo, setCodigo] = useState<number | null>(null)
  const [copiado, setCopiado] = useState(false)
  useEffect(() => { api.codigoNegocio().then(r => setCodigo(r.codigo), () => setCodigo(null)) }, [])
  if (codigo === null || codigo === 1) return null
  return (
    <div className="aviso-seg">
      <b>Código de tu negocio: {codigo}</b>
      <small>Lo más fácil: mándales el enlace, ya trae el código y solo escriben su PIN. O que lo escriban una sola vez en su celular (en «Tengo un código de negocio»), junto con su PIN.</small>
      <button className="chico-ghost fuerte" style={{ alignSelf: "flex-start", marginTop: 8 }} onClick={() => {
        const enlace = enlaceDeTrabajadores(window.location.origin, codigo)
        if (navigator.share) void navigator.share({ title: 'Entrar a la caja', url: enlace }).catch(() => undefined)
        else void navigator.clipboard?.writeText(enlace).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 2500) }, () => undefined)
      }}>{copiado ? 'Enlace copiado' : 'Enviar enlace a mis trabajadores'}</button>
    </div>
  )
}

/** «Perdí un celular»: invalida todas las sesiones abiertas del negocio. Hay que volver a entrar. */
export function CerrarSesiones({ avisar }: { avisar: (m: string) => void }) {
  const [abierto, setAbierto] = useState(false)
  const [conEquipo, setConEquipo] = useState(false)
  const [enviando, setEnviando] = useState(false)

  const cerrar = async () => {
    setEnviando(true)
    try {
      await api.cerrarSesiones(conEquipo)
      // Esta misma sesión también queda cerrada: se vuelve a la pantalla de entrada
      sesion.cerrar()
    } catch {
      avisar('@alerta No se pudo. Revisa la señal.')
      setEnviando(false)
    }
  }

  return (
    <div className="seg-bloque">
      <h3>Si perdiste un celular</h3>
      <p className="ayuda">Cierra la sesión en todos los celulares donde alguien haya entrado, el tuyo incluido. Después entras de nuevo con tu PIN o tu cuenta.</p>
      {!abierto ? (
        <button className="big ghost" onClick={() => setAbierto(true)}>Cerrar sesión en todos los celulares</button>
      ) : (
        <>
          <div className="interruptor-fila">
            <span><b>También a mi equipo</b><small>Tus trabajadores tendrán que volver a escribir su PIN</small></span>
            <button role="switch" aria-checked={conEquipo} aria-label="También a mi equipo" className={'interruptor' + (conEquipo ? ' on' : '')} onClick={() => setConEquipo(!conEquipo)}><i /></button>
          </div>
          <div className="acciones">
            <button className="big primario" disabled={enviando} onClick={() => void cerrar()}>{enviando ? 'Cerrando…' : 'Sí, cerrar todas'}</button>
            <button className="big ghost" disabled={enviando} onClick={() => setAbierto(false)}>No, dejarlas</button>
          </div>
        </>
      )}
    </div>
  )
}

/** Consejos cortos para que la caja no se filtre. */
export function ConsejosSeguridad() {
  return (
    <div className="seg-bloque">
      <h3>Para cuidar tu caja</h3>
      <ul className="seg-lista">
        <li>Cada trabajador usa su propio PIN y no se lo presta a nadie.</li>
        <li>Si alguien deja de trabajar contigo, desactívalo en Equipo: su celular deja de entrar al instante.</li>
        <li>Activa Face ID en tu celular y no compartas tu PIN.</li>
        <li>Si se pierde un celular, cierra las sesiones aquí mismo.</li>
      </ul>
    </div>
  )
}
