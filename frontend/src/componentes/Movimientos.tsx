import { useEffect, useState } from 'react'
import { api } from '../api'
import { pesos } from '../formato'
import type { LugarPlata, MovimientoPlata } from '../tipos'
import { LUGARES_PLATA } from './TecladoMonto'

const nombreLugar = (l: LugarPlata) => LUGARES_PLATA.find(x => x.valor === l)?.texto ?? l

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/** Lo que se puede borrar desde Movimientos: los ingresos y lo que te pagaste. */
const borrable = (m: MovimientoPlata) => (m.tipo === 'INGRESO' || m.tipo === 'RETIRO') && !!m.clientUid

function hoyBogota(): string {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date()) } catch { return '' }
}

function etiquetaDia(dia: string): string {
  if (dia === hoyBogota()) return 'Hoy'
  const [, m, d] = dia.split('-')
  return `${Number(d)} ${MESES[Number(m) - 1] ?? ''}`
}

/** Todo lo que movió la plata en los últimos días, día por día. */
export function PanelHistorial({ onCambio, avisar }: { onCambio: (m: string) => void; avisar: (m: string) => void }) {
  const [movs, setMovs] = useState<MovimientoPlata[] | null>(null)
  const [error, setError] = useState(false)
  const [porBorrar, setPorBorrar] = useState<string | null>(null)

  const cargar = () => api.movimientosPlata(14).then(setMovs).catch(() => setError(true))
  useEffect(() => { void cargar() }, [])

  const tocar = async (m: MovimientoPlata) => {
    if (!borrable(m) || !m.clientUid) return
    if (porBorrar !== m.clientUid) { setPorBorrar(m.clientUid); return }
    try {
      if (m.tipo === 'RETIRO') await api.borrarRetiro(m.clientUid)
      else await api.borrarIngreso(m.clientUid)
      setPorBorrar(null)
      onCambio(m.tipo === 'RETIRO' ? 'Borrado lo que te pagaste' : 'Ingreso borrado')
      void cargar()
    } catch {
      avisar('@alerta No se pudo borrar, revisa la señal')
    }
  }

  if (error) return <><h2>Movimientos</h2><p className="aviso">Sin señal para ver los movimientos.</p></>
  if (!movs) return <><h2>Movimientos</h2><p className="mut">Cargando…</p></>

  const dias = [...new Set(movs.map(m => m.dia))]
  /** Ese día también vendió alguien del equipo: ahí sí vale la pena decir cuáles fueron tuyas. */
  const hayEquipo = (dia: string) => movs.some(m => m.dia === dia && m.quien && m.quien !== 'Tú')
  return (
    <>
      <h2>Movimientos</h2>
      <p className="mut">Lo que movió tu plata en los últimos 14 días. Toca un ingreso o un «Me pagué» dos veces para borrarlo.</p>
      {!movs.length && <p className="mut">Todavía no hay movimientos.</p>}
      <div className="pedido-lista">
        {dias.map(dia => (
          <div className="list" key={dia}>
            <h3>{etiquetaDia(dia)}</h3>
            {movs.filter(m => m.dia === dia).map((m, i) => (
              <button type="button" key={dia + i} className="pago-fila" onClick={() => void tocar(m)}
                disabled={!borrable(m)} style={borrable(m) ? undefined : { cursor: 'default' }}>
                <div className="pago-info">
                  <b>{m.concepto}</b>
                  <span className="mut">
                    {m.hora} · {nombreLugar(m.lugar)}{m.quien === 'Tú' && hayEquipo(dia) ? ' · las vendiste tú' : ''}
                    {borrable(m) && porBorrar === m.clientUid && <span className="aviso"> · toca otra vez para borrar</span>}
                  </span>
                </div>
                {m.tipo === 'TRASLADO'
                  ? <span className="mut">↔</span>
                  : <b className={m.monto < 0 ? 'aviso' : 'ok-dinero'}>{(m.monto > 0 ? '+' : '') + pesos(m.monto)}</b>}
              </button>
            ))}
          </div>
        ))}
      </div>
    </>
  )
}
