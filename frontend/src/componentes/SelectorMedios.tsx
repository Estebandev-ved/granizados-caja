import { useState } from 'react'
import { CATALOGO_MEDIOS, MAX_MEDIOS, MAX_NOMBRE_MEDIO, alternarMedio, limpiarMedios } from '../medios'
import { Icono } from './Icono'
import { LogoMedio } from './LogosPago'

/**
 * Cuáles medios de pago, además de Nequi y efectivo, aparecen al cobrar. Se escogen del catálogo o se escribe uno propio.
 * Guardar los deja en el perfil del negocio, así los ven también los trabajadores.
 */
export function SelectorMedios({ actuales, onGuardar }: { actuales: string[]; onGuardar: (m: string[]) => Promise<void> }) {
  const [lista, setLista] = useState(actuales)
  const [propio, setPropio] = useState('')
  const [guardando, setGuardando] = useState(false)
  const catalogo = CATALOGO_MEDIOS.map(m => m.nombre)
  const propios = lista.filter(m => !catalogo.some(c => c.toLowerCase() === m.toLowerCase()))
  const lleno = lista.length >= MAX_MEDIOS
  const agregarPropio = () => {
    if (!propio.trim()) return
    setLista(l => limpiarMedios([...l, propio]))
    setPropio('')
  }
  const guardar = async () => {
    setGuardando(true)
    try { await onGuardar(lista) } finally { setGuardando(false) }
  }
  const igual = lista.length === actuales.length && lista.every((m, i) => m === actuales[i])

  return (
    <div className="medios-selector">
      <p className="mut">Además de Nequi y efectivo. La plata de estos entra a tu cuenta y se ve con su nombre en tus ventas.</p>
      <div className="medios-cuadricula" role="group" aria-label="Medios de pago">
        {[...catalogo, ...propios].map(n => {
          const on = lista.some(m => m.toLowerCase() === n.toLowerCase())
          return (
            <button type="button" key={n} aria-pressed={on} className={on ? 'on' : ''} disabled={!on && lleno} onClick={() => setLista(l => alternarMedio(l, n))}>
              <LogoMedio nombre={n} tam={34} />
              <span>{n}</span>
              {on && <i className="medios-check"><Icono nombre="check" tam={13} /></i>}
            </button>
          )
        })}
      </div>
      <div className="medios-propio">
        <input aria-label="Otro medio de pago" maxLength={MAX_NOMBRE_MEDIO} value={propio} placeholder="Otro: Llave, Addi, PayPal…" disabled={lleno}
          onChange={e => setPropio(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); agregarPropio() } }} />
        <button type="button" className="ghost" disabled={!propio.trim() || lleno} onClick={agregarPropio}>Agregar</button>
      </div>
      {lleno && <small className="mut">Máximo {MAX_MEDIOS} medios: quita uno para agregar otro.</small>}
      <button type="button" className="big primario" disabled={guardando || igual} onClick={() => void guardar()}>
        {guardando ? 'Guardando…' : igual ? 'Escoge los que uses' : 'Guardar medios de pago'}
      </button>
    </div>
  )
}
