import { useState } from 'react'
import { api } from '../api'
import { enlaceDeAcceso } from '../accesoExterno'

/**
 * El enlace personal de un trabajador: el dueño se lo manda por WhatsApp y el trabajador, con tocarlo una vez, queda
 * adentro de su negocio sin escribir nada. Vale 2 días y deja de servir si lo desactivan o le cambian el PIN.
 */
export function EnlaceTrabajador({ id, nombre }: { id: number; nombre: string }) {
  const [estado, setEstado] = useState<'quieto' | 'pidiendo' | 'copiado' | 'error'>('quieto')
  // Si el aparato no deja compartir ni copiar, el enlace se muestra para copiarlo a mano
  const [manual, setManual] = useState('')

  const enviar = async () => {
    if (estado === 'pidiendo') return
    setEstado('pidiendo')
    try {
      const { codigo } = await api.invitarTrabajador(id)
      const enlace = enlaceDeAcceso(window.location.origin, codigo)
      const texto = `Hola ${nombre}, toca este enlace para entrar a la caja (sirve 2 días): ${enlace}`
      if (navigator.share) {
        await navigator.share({ text: texto }).catch(() => undefined)
        setEstado('quieto')
      } else {
        const copiado = await navigator.clipboard?.writeText(texto).then(() => true, () => false)
        if (copiado) {
          setEstado('copiado')
          setTimeout(() => setEstado('quieto'), 3000)
        } else {
          setManual(texto)
          setEstado('quieto')
        }
      }
    } catch {
      setEstado('error')
    }
  }

  return (
    <div className="aviso-seg">
      <b>Acceso de {nombre}</b>
      <small>
        Mándale este enlace: lo toca una vez y queda adentro de tu negocio, sin escribir nada. Después también entra con su PIN.
        {estado === 'error' ? ' No se pudo crear el enlace: revisa la señal e intenta otra vez.' : ''}
      </small>
      {manual && (
        <textarea className="campo" readOnly rows={3} value={manual} onFocus={e => e.currentTarget.select()}
                  aria-label="Enlace de acceso" style={{ marginTop: 8 }} />
      )}
      <button className="chico-ghost fuerte" style={{ alignSelf: 'flex-start', marginTop: 8 }} onClick={() => void enviar()} disabled={estado === 'pidiendo'}>
        {estado === 'copiado' ? 'Enlace copiado: pégalo en WhatsApp' : estado === 'pidiendo' ? 'Creando…' : 'Enviar enlace de acceso'}
      </button>
    </div>
  )
}
