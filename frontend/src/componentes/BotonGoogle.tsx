import { useEffect, useRef, useState } from 'react'

const GUION = 'https://accounts.google.com/gsi/client'

interface GoogleId {
  initialize: (o: { client_id: string; callback: (r: { credential: string }) => void }) => void
  renderButton: (donde: HTMLElement, o: Record<string, string | number>) => void
}

const googleId = () => (window as unknown as { google?: { accounts?: { id?: GoogleId } } }).google?.accounts?.id

let cargando: Promise<void> | null = null

/** El guion de Google se pide una sola vez, y solo en la pantalla de entrada. */
function cargarGoogle(): Promise<void> {
  if (googleId()) return Promise.resolve()
  cargando ??= new Promise<void>((listo, fallo) => {
    const guion = document.createElement('script')
    guion.src = GUION
    guion.async = true
    guion.onload = () => listo()
    guion.onerror = () => { cargando = null; guion.remove(); fallo(new Error('sin Google')) }
    document.head.appendChild(guion)
  })
  return cargando
}

/** El botón oficial de Google. Sin señal no aparece: queda el correo y la contraseña. */
export function BotonGoogle({ clientId, onCredencial }: { clientId: string; onCredencial: (credencial: string) => void }) {
  const caja = useRef<HTMLDivElement>(null)
  const accion = useRef(onCredencial)
  const [fallo, setFallo] = useState(false)
  useEffect(() => { accion.current = onCredencial })

  useEffect(() => {
    let vivo = true
    cargarGoogle().then(() => {
      const google = googleId()
      if (!vivo || !caja.current || !google) return
      google.initialize({ client_id: clientId, callback: r => accion.current(r.credential) })
      google.renderButton(caja.current, {
        theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', locale: 'es',
        width: Math.min(320, caja.current.offsetWidth || 280),
      })
    }).catch(() => { if (vivo) setFallo(true) })
    return () => { vivo = false }
  }, [clientId])

  if (fallo) return null
  return <div ref={caja} className="boton-google" />
}
