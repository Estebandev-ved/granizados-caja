import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { diaBogota } from '../estadoLocal'
import { pesos } from '../formato'
import { usePerfil } from '../perfil'
import { armarRecibo } from '../recibo'
import type { VentaReciente } from '../tipos'

/**
 * Imprimir el recibo de una venta. Devuelve la función `imprimir(venta)` y el nodo que hay que poner en la pantalla:
 * el recibo vive en la página (escondido) y solo se ve al imprimir, así sirve con cualquier impresora del celular o el
 * computador, también de tickets.
 */
export function useRecibo(): [(v: VentaReciente[]) => void, ReactNode] {
  const perfil = usePerfil()
  const [venta, setVenta] = useState<VentaReciente[] | null>(null)

  useEffect(() => {
    if (!venta) return
    const terminar = () => setVenta(null)
    window.addEventListener('afterprint', terminar)
    // Un cuadro después de pintar el recibo, para que salga completo en la vista de impresión
    const id = requestAnimationFrame(() => requestAnimationFrame(() => window.print()))
    return () => { cancelAnimationFrame(id); window.removeEventListener('afterprint', terminar) }
  }, [venta])

  const r = venta ? armarRecibo(venta, perfil, diaBogota(), pesos) : null
  const nodo = r && createPortal(
    <div id="recibo-impresion" aria-hidden="true">
      <h1>{r.negocio}</h1>
      {r.datos.map(d => <p key={d}>{d}</p>)}
      <hr />
      <p><b>{r.titulo}</b> N.º {r.numero}</p>
      <p>{r.fecha}</p>
      <hr />
      {r.lineas.map((l, i) => <div className="recibo-linea" key={i}><span>{l.texto}</span><span>{l.valor}</span></div>)}
      <hr />
      <div className="recibo-linea total"><span>TOTAL</span><span>{r.total}</span></div>
      <p>Pago: {r.pago}</p>
      <hr />
      <p className="centro">{r.pie}</p>
      <p className="centro pequeno">{r.aviso}</p>
    </div>,
    document.body,
  )
  return [setVenta, nodo]
}
