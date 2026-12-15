import { useEffect, useState } from 'react'
import { aEntero, pesos } from '../formato'
import { CampoNumero } from './CampoNumero'

const BILLETES = [2000, 5000, 10000, 20000, 50000, 100000]
/** Si el cajero la deja abierta, sigue abierta en la siguiente venta. */
const CLAVE = 'gz_vueltas'

function estabaAbierta(): boolean {
  try { return localStorage.getItem(CLAVE) === '1' } catch { return false }
}

/** «¿Con cuánto paga?»: tocas el billete (o escribes lo que te dieron) y dice cuánto devolver. */
export function Vueltas({ total, onAbrir }: { total: number; onAbrir?: (abierta: boolean) => void }) {
  const [abierta, setAbierta] = useState(estabaAbierta)
  // Lo que entregó el cliente; null = todavía el billete de siempre (10.000 o el primero que alcance)
  const [escrito, setEscrito] = useState<string | null>(null)
  const sugerido = [10000, 20000, 50000, 100000].find(b => b >= total) ?? 0
  const pago = escrito === null ? sugerido : aEntero(escrito)

  useEffect(() => { onAbrir?.(abierta) }, [abierta, onAbrir])

  const alternar = () => {
    try { localStorage.setItem(CLAVE, abierta ? '0' : '1') } catch { /* modo privado */ }
    setAbierta(!abierta)
  }

  return (
    <div className="vueltas">
      <button type="button" className="link" onClick={alternar}>{abierta ? 'Ocultar vueltas' : '¿Con cuánto paga?'}</button>
      {abierta && (
        <>
          <div className="chips vuelto">
            {BILLETES.filter(b => b >= total).map(b => (
              <button key={b} type="button" className={pago === b ? 'on' : ''} onClick={() => setEscrito(String(b))}>{pesos(b)}</button>
            ))}
          </div>
          <div className="vueltas-fila">
            <CampoNumero miles aria-label="Con cuánto paga" placeholder="Otro valor" value={escrito ?? ''} onCambio={setEscrito} />
            <output className={pago > 0 && pago < total ? 'aviso' : ''}>
              {pago <= 0 ? '' : pago < total ? 'Faltan ' + pesos(total - pago) : <>Vueltas: <b>{pesos(pago - total)}</b></>}
            </output>
          </div>
        </>
      )}
    </div>
  )
}
