import { useEffect } from 'react'
import { pesos } from '../formato'
import type { LugarPlata } from '../tipos'
import { Icono } from './Icono'

/** Las piezas de una app de movimientos: el monto grande, su teclado y el selector de dónde está la plata. */

export const LUGARES_PLATA: { valor: LugarPlata; texto: string; icono: string }[] = [
  { valor: 'CAJA', texto: 'Caja', icono: 'billete' },
  { valor: 'NEQUI', texto: 'Nequi', icono: 'celular' },
  { valor: 'CASA', texto: 'Casa', icono: 'casa' },
]

const MAX_DIGITOS = 9
const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'borrar']

/** El monto (solo dígitos) después de tocar una tecla. */
export function teclearMonto(monto: string, tecla: string): string {
  if (tecla === 'borrar') return monto.slice(0, -1)
  if (!monto && (tecla === '0' || tecla === '000')) return monto
  return (monto + tecla).slice(0, MAX_DIGITOS)
}

export function MontoGrande({ n, etiqueta }: { n: number; etiqueta: string }) {
  return (
    <div className={'gasto-monto' + (n ? '' : ' vacio')} role="status" aria-label={etiqueta}>
      <span className="gasto-signo">$</span>
      <b>{n ? pesos(n).replace(/^\$\s?/, '') : '0'}</b>
    </div>
  )
}

/** El teclado numérico. En un computador el monto también se escribe con el teclado (si no está en otro campo). */
export function Teclado({ onTecla }: { onTecla: (tecla: string) => void }) {
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (/^[0-9]$/.test(e.key)) onTecla(e.key)
      else if (e.key === 'Backspace') onTecla('borrar')
    }
    window.addEventListener('keydown', alTeclear)
    return () => window.removeEventListener('keydown', alTeclear)
  })

  return (
    <div className="gasto-teclado" role="group" aria-label="Teclado del monto">
      {TECLAS.map(t => (
        <button type="button" key={t} aria-label={t === 'borrar' ? 'Borrar' : t} onClick={() => onTecla(t)}>
          {t === 'borrar' ? <Icono nombre="borrar" tam={22} /> : t}
        </button>
      ))}
    </div>
  )
}

export function SelectorLugar({ etiqueta, valor, onCambio }: {
  etiqueta: string
  valor: LugarPlata | null
  onCambio: (l: LugarPlata) => void
}) {
  return (
    <div className="gasto-lugares" role="radiogroup" aria-label={etiqueta}>
      {LUGARES_PLATA.map(l => (
        <button type="button" role="radio" aria-checked={valor === l.valor} key={l.valor} className={valor === l.valor ? 'on' : ''}
          onClick={() => onCambio(l.valor)}>
          <Icono nombre={l.icono} tam={18} /> {l.texto}
        </button>
      ))}
    </div>
  )
}
