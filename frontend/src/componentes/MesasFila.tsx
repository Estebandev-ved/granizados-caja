import { pesos } from '../formato'
import { totalDeCuenta, type Cuentas } from '../mesas'
import type { Producto } from '../tipos'

/** La clave de lo que se vende sin mesa (barra, para llevar). */
export const MOSTRADOR = ''

/**
 * La fila de mesas arriba de Vender: se toca la mesa y luego lo que piden. Las mesas con la cuenta abierta se marcan y
 * dicen lo que llevan, así se ve de un vistazo cuáles están ocupadas.
 */
export function MesasFila({ mesas, cuentas, productos, elegida, onElegir }: {
  mesas: string[]
  cuentas: Cuentas
  productos: readonly Producto[]
  /** La clave de la mesa escogida (`MOSTRADOR` = sin mesa). */
  elegida: string
  onElegir: (clave: string) => void
}) {
  // Una mesa renombrada con la cuenta abierta no se pierde: sigue saliendo hasta que se cobre
  const huerfanas = Object.keys(cuentas).filter(k => k !== MOSTRADOR && !mesas.includes(k))
  const todas = [MOSTRADOR, ...mesas, ...huerfanas]
  return (
    <div className="mesas-fila" role="group" aria-label="Mesas">
      {todas.map(clave => {
        const total = totalDeCuenta(cuentas[clave], productos)
        const abierta = total > 0
        return (
          <button type="button" key={clave || 'mostrador'} aria-pressed={elegida === clave}
            className={'mesa-chip' + (elegida === clave ? ' on' : '') + (abierta ? ' abierta' : '')} onClick={() => onElegir(clave)}>
            <b>{clave || 'Mostrador'}</b>
            {abierta ? <small>{pesos(total)}</small> : <small>{clave ? 'libre' : 'sin mesa'}</small>}
          </button>
        )
      })}
    </div>
  )
}
