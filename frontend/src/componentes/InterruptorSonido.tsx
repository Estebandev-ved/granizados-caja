import { useState } from 'react'
import { prenderSonido, sonidoPrendido, sonidoVenta } from '../sonido'
import { Icono } from './Icono'

/** Prende o apaga el sonido alegre de cada venta en este celular. Al prenderlo suena una vez para probarlo. */
export function InterruptorSonido({ fila = false }: { fila?: boolean }) {
  const [prendido, setPrendido] = useState(() => sonidoPrendido())

  const cambiar = () => {
    const nuevo = !prendido
    prenderSonido(nuevo)
    setPrendido(nuevo)
    if (nuevo) sonidoVenta()
  }

  if (fila) {
    return (
      <div className="aj-fila">
        <span className="config-icono"><Icono nombre="sonido" /></span>
        <span className="menu-texto"><b>Sonido de ventas</b><small>Suena una vez con cada venta</small></span>
        <button type="button" role="switch" aria-checked={prendido} aria-label="Sonido de ventas"
          className={'interruptor' + (prendido ? ' on' : '')} onClick={cambiar}><i /></button>
      </div>
    )
  }

  return (
    <button className="big ghost" onClick={cambiar} aria-pressed={prendido}>
      <Icono nombre={prendido ? 'campana' : 'campanaoff'} /> {prendido ? 'Sonido de ventas: prendido' : 'Sonido de ventas: apagado'}
    </button>
  )
}
