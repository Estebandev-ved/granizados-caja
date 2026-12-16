import { pesos } from '../formato'
import { DIBUJOS_RUBRO } from './Icono'
import { useFoto } from '../fotos'
import { etiquetaTipo, usePerfil } from '../perfil'
import type { Producto } from '../tipos'

/** `alcanza` (opcional): aviso corto de cuánto dura lo que queda, según el ritmo de venta. */
export function TarjetaProducto({ p, onClick, alcanza, restante, indice = 0, marcados = 0 }: {
  p: Producto
  /** Posición en la lista: escalona la animación de entrada. */
  indice?: number
  onClick: () => void
  alcanza?: string
  /** Lo que te queda de la carga de hoy. `undefined` = no hay carga; `null` = ese sabor no lo llevas hoy. */
  restante?: number | null
  /** En "Varios a la vez": cuántos de este sabor van para cobrar. */
  marcados?: number
}) {
  const perfil = usePerfil()
  const contado = !p.sinInventario // lo que se prepara al momento no muestra cuántos quedan
  const conCarga = contado && restante !== undefined
  const fuera = conCarga && restante === null
  const cantidad = conCarga ? (restante ?? 0) : p.stock
  const nivel = conCarga
    ? (cantidad <= 0 ? 'out' : cantidad <= 1 ? 'low' : '')
    : !contado ? ''
    : p.stock <= 0 ? 'out' : p.stock <= p.stockMinimo ? 'low' : ''
  return (
    <button className={'prod' + (fuera ? ' fuera' : '') + (marcados ? ' marcado' : '')} onClick={onClick} style={{ '--i': Math.min(indice, 12) } as React.CSSProperties}>
      {marcados > 0 && <span className="prod-marca" aria-label={marcados + ' para cobrar'}>{marcados}</span>}
      <div className="prod-cabeza">
        <IconoProducto p={p} />
        <div>
          <b>{p.sabor}</b>
          {p.tipo !== 'NORMAL' && <div className="tipo">{etiquetaTipo(perfil, p.tipo).toLowerCase()}</div>}
        </div>
      </div>
      <div className="fila">
        <span className="precio">{pesos(p.precio)}</span>
        {contado && <span className={'stock ' + nivel}>{fuera ? '—' : cantidad <= 0 ? 'Agotado' : <>{cantidad}<small> quedan</small></>}</span>}
      </div>
      {alcanza && <span className="alcanza">{alcanza}</span>}
    </button>
  )
}

/** La foto del producto si la tiene; si no, el dibujo del rubro. */
function IconoProducto({ p }: { p: Producto }) {
  const { rubro } = usePerfil()
  const foto = useFoto(p.id, p.foto)
  if (foto) return <img className="prod-icono con-foto" src={foto} alt="" />
  return (
    <span className="prod-icono" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {DIBUJOS_RUBRO[rubro].map(d => <path key={d} d={d} />)}
      </svg>
    </span>
  )
}
