import { useRef, useState } from 'react'
import { api } from '../api'
import { nuevoUid } from '../estadoLocal'
import { pesos, vibrar } from '../formato'
import type { LugarPlata } from '../tipos'
import { LUGARES_PLATA, MontoGrande, SelectorLugar, Teclado, teclearMonto } from './TecladoMonto'

export type TipoPlata = 'ingreso' | 'traslado' | 'retiro'

const TEXTOS: Record<TipoPlata, { titulo: string; ayuda: string; listo: string }> = {
  ingreso: { titulo: 'Entró plata', ayuda: 'Plata que no es una venta: el pago de una deuda, un aporte…', listo: '✓ Ingreso anotado' },
  traslado: { titulo: 'Pasé plata', ayuda: 'De un lugar a otro: el total no cambia.', listo: '✓ Plata movida' },
  retiro: { titulo: 'Me pagué', ayuda: 'Lo que sacas para ti. Baja tu plata, pero no es un gasto: la ganancia no cambia.', listo: '✓ Anotado lo que te pagaste' },
}

/** Avisa a Mi plata que algo cambió, para que vuelva a pedir el saldo. */
export const EVENTO_PLATA = 'gz-plata'

const nombre = (l: LugarPlata) => LUGARES_PLATA.find(x => x.valor === l)?.texto ?? l

/** Anotar plata que entra, que se pasa de un lugar a otro o que te pagas. Necesita señal (no va en la cola). */
export function PanelPlata({ tipo, onListo, avisar }: {
  tipo: TipoPlata
  onListo: (mensaje: string) => void
  avisar: (m: string) => void
}) {
  const [monto, setMonto] = useState('')
  const [lugar, setLugar] = useState<LugarPlata>('CAJA')
  const [hacia, setHacia] = useState<LugarPlata>('CASA')
  const [esGanancia, setEsGanancia] = useState(true)
  const [nota, setNota] = useState('')
  const [verNota, setVerNota] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const uid = useRef(nuevoUid()) // un doble toque o un reintento no puede meter dos movimientos

  const n = Number(monto)
  const iguales = tipo === 'traslado' && lugar === hacia
  const falta = !n ? 'Escribe cuánto fue' : iguales ? 'Escoge dos lugares distintos' : null
  const t = TEXTOS[tipo]

  const guardar = async () => {
    if (falta || enviando) return
    setEnviando(true)
    const clientUid = uid.current
    try {
      if (tipo === 'ingreso') await api.ingreso({ clientUid, concepto: nota.trim(), monto: n, lugar, cuentaGanancia: esGanancia })
      else if (tipo === 'traslado') await api.trasladar({ clientUid, monto: n, desde: lugar, hacia })
      else await api.retirar({ clientUid, monto: n, lugar, nota: nota.trim() })
      vibrar()
      window.dispatchEvent(new Event(EVENTO_PLATA))
      onListo(t.listo)
    } catch {
      setEnviando(false)
      avisar('@alerta No se pudo guardar, revisa la señal')
    }
  }

  const textoBoton = tipo === 'ingreso' ? 'Anotar ' + pesos(n)
    : tipo === 'traslado' ? `Pasar ${pesos(n)} a ${nombre(hacia)}`
    : 'Me pagué ' + pesos(n)

  return (
    <form className="gasto-form" onSubmit={e => { e.preventDefault(); void guardar() }}>
      <div className="gasto-cabeza"><h2>{t.titulo}</h2></div>
      <p className="gasto-linea mut">{t.ayuda}</p>
      <MontoGrande n={n} etiqueta="Monto" />
      <Teclado onTecla={k => setMonto(m => teclearMonto(m, k))} />

      <h3 className="gasto-titulo">{tipo === 'ingreso' ? '¿Dónde quedó?' : tipo === 'traslado' ? 'Sale de' : '¿De dónde salió?'}</h3>
      <SelectorLugar etiqueta={tipo === 'ingreso' ? 'Dónde quedó' : 'De dónde sale'} valor={lugar} onCambio={setLugar} />

      {tipo === 'traslado' && (
        <>
          <h3 className="gasto-titulo">Va para</h3>
          <SelectorLugar etiqueta="Hacia dónde va" valor={hacia} onCambio={setHacia} />
        </>
      )}

      {tipo === 'ingreso' && (
        <>
          <h3 className="gasto-titulo">¿Es ganancia?</h3>
          <div className="chips izq" role="radiogroup" aria-label="Es ganancia">
            <button type="button" role="radio" aria-checked={esGanancia} className={esGanancia ? 'on' : ''} onClick={() => setEsGanancia(true)}>Sí, es ganancia</button>
            <button type="button" role="radio" aria-checked={!esGanancia} className={!esGanancia ? 'on' : ''} onClick={() => setEsGanancia(false)}>No, es plata mía</button>
          </div>
          <p className="mut">{esGanancia ? 'Algo que te debían por una venta: suma a la ganancia de hoy.' : 'Un aporte tuyo: entra a tu plata pero no cuenta como ganancia.'}</p>
        </>
      )}

      {tipo !== 'traslado' && (!verNota ? (
        <button type="button" className="link gasto-agregar" onClick={() => setVerNota(true)}>Agregar una nota</button>
      ) : (
        <div className="campo">
          <label htmlFor="mov-nota">{tipo === 'ingreso' ? '¿De qué? (opcional)' : 'Nota (opcional)'}</label>
          <input id="mov-nota" maxLength={tipo === 'ingreso' ? 120 : 80} autoFocus value={nota} onChange={e => setNota(e.target.value)}
            placeholder={tipo === 'ingreso' ? 'Ej: pago de una deuda' : 'Ej: quincena'} />
        </div>
      ))}

      <div className="gasto-guardar">
        <button className="big primario" type="submit" disabled={!!falta || enviando}>
          {enviando ? 'Guardando…' : falta ?? textoBoton}
        </button>
      </div>
    </form>
  )
}
