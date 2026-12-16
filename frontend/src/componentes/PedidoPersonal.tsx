import { useState } from 'react'
import { CADA, COMO, MAX_NOTA_COMPRA, consejoDeCompra, limpiarCompra, type Compra } from '../compra'
import { nombreProveedor, type Perfil } from '../perfil'

/**
 * Cómo le compras a tu proveedor: si armas pedidos o no, cómo los haces y cada cuánto. La caja se ajusta a eso
 * (el botón de Hoy, los días que cubre el pedido, lo que pasa al terminar y el consejo).
 */
export function PedidoPersonal({ perfil, onGuardar }: { perfil: Perfil; onGuardar: (p: Perfil) => Promise<void> }) {
  const [c, setC] = useState<Compra>(perfil.compra ?? {})
  const [guardando, setGuardando] = useState(false)
  const activa = c.activa !== false
  const nuevo: Perfil = { ...perfil, compra: limpiarCompra(c) }
  const cambio = JSON.stringify(limpiarCompra(c) ?? null) !== JSON.stringify(perfil.compra ?? null)
  const guardar = async () => {
    setGuardando(true)
    try { await onGuardar(nuevo) } finally { setGuardando(false) }
  }
  const consejo = activa ? consejoDeCompra(nuevo) : null

  return (
    <div className="pedido-personal">
      <span className="campo-etiqueta">¿Armas pedidos a tu proveedor?</span>
      <div className="chips izq" role="radiogroup" aria-label="Armar pedidos">
        <button type="button" role="radio" aria-checked={activa} className={activa ? 'on' : ''} onClick={() => setC(p => ({ ...p, activa: undefined }))}>Sí, los armo aquí</button>
        <button type="button" role="radio" aria-checked={!activa} className={!activa ? 'on' : ''} onClick={() => setC(p => ({ ...p, activa: false }))}>No, no lo uso</button>
      </div>
      {!activa && <p className="mut">Se esconde «Armar pedido» de Hoy y lo del pedido en la caja. Cuando lo quieras, lo prendes aquí.</p>}
      {activa && (
        <>
          <span className="campo-etiqueta">¿Cómo le compras a {nombreProveedor(perfil)}?</span>
          <div className="chips izq" role="radiogroup" aria-label="Cómo compras">
            {COMO.map(x => (
              <button type="button" role="radio" aria-checked={c.como === x.id} key={x.id} className={c.como === x.id ? 'on' : ''}
                onClick={() => setC(p => ({ ...p, como: x.id }))}>{x.texto}</button>
            ))}
          </div>
          <span className="campo-etiqueta">¿Cada cuánto?</span>
          <div className="chips izq" role="radiogroup" aria-label="Cada cuánto compras">
            {CADA.map(x => (
              <button type="button" role="radio" aria-checked={c.cada === x.dias} key={x.dias} className={c.cada === x.dias ? 'on' : ''}
                onClick={() => setC(p => ({ ...p, cada: x.dias }))}>{x.texto}</button>
            ))}
          </div>
          <label className="campo-etiqueta" htmlFor="compra-nota">Algo que quieras acordarte de él (opcional)</label>
          <input id="compra-nota" maxLength={MAX_NOTA_COMPRA} value={c.nota ?? ''} placeholder="Ej: pedido mínimo $200.000, despacha martes y viernes"
            onChange={e => setC(p => ({ ...p, nota: e.target.value }))} />
          {consejo && <p className="consejo-compra">{consejo}</p>}
        </>
      )}
      <button type="button" className="big primario" disabled={guardando || !cambio} onClick={() => void guardar()}>
        {guardando ? 'Guardando…' : cambio ? 'Guardar' : 'Sin cambios'}
      </button>
    </div>
  )
}
