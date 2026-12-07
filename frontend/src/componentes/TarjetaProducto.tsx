import { pesos } from '../formato'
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
  const conCarga = restante !== undefined
  const fuera = conCarga && restante === null
  const cantidad = conCarga ? (restante ?? 0) : p.stock
  const nivel = conCarga
    ? (cantidad <= 0 ? 'out' : cantidad <= 1 ? 'low' : '')
    : p.stock <= 0 ? 'out' : p.stock <= p.stockMinimo ? 'low' : ''
  return (
    <button className={'prod' + (fuera ? ' fuera' : '') + (marcados ? ' marcado' : '')} onClick={onClick} style={{ '--i': Math.min(indice, 12) } as React.CSSProperties}>
      {marcados > 0 && <span className="prod-marca" aria-label={marcados + ' para cobrar'}>{marcados}</span>}
      <div className="prod-cabeza">
        <IconoRubro />
        <div>
          <b>{p.sabor}</b>
          {p.tipo !== 'NORMAL' && <div className="tipo">{etiquetaTipo(perfil, p.tipo).toLowerCase()}</div>}
        </div>
      </div>
      <div className="fila">
        <span className="precio">{pesos(p.precio)}</span>
        <span className={'stock ' + nivel}>{fuera ? '—' : cantidad <= 0 ? 'Agotado' : <>{cantidad}<small> quedan</small></>}</span>
      </div>
      {alcanza && <span className="alcanza">{alcanza}</span>}
    </button>
  )
}

const DIBUJOS = {
  // Copa con pitillo
  granizados: ['M4 4h16l-6.5 8v6h3M13.5 12v6h-3', 'M6.5 8h11'],
  // Pocillo humeante
  cafe: ['M5 10h11v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z', 'M16 11h1.5a2.5 2.5 0 0 1 0 5H16', 'M8.5 3.5v3M12.5 3.5v3'],
  // Hamburguesa
  comida: ['M4 10a8 6 0 0 1 16 0z', 'M3.5 13.5h17', 'M4.5 17h15a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3z'],
  // Bolsa de compras
  otro: ['M5 8h14l-1 12H6z', 'M9 8V6.5a3 3 0 0 1 6 0V8'],
}

function IconoRubro() {
  const { rubro } = usePerfil()
  return (
    <span className="prod-icono" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {DIBUJOS[rubro].map(d => <path key={d} d={d} />)}
      </svg>
    </span>
  )
}
