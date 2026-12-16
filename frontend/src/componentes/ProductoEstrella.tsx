import { useEffect, useState } from 'react'
import { api } from '../api'
import { diaBogota } from '../estadoLocal'
import { estrellaDe, type Vendido } from '../estrella'
import { pesos } from '../formato'
import { palabraItem, usePerfil } from '../perfil'
import { rangoDe } from '../reportes'
import { Icono } from './Icono'

const PERIODOS = { hoy: 'Hoy', semana: 'Semana', mes: 'Mes' } as const
type Periodo = keyof typeof PERIODOS
const VISIBLES = 5

/** Lo que más se vende: hoy (sale de lo anotado, sin señal) o en la semana y el mes (los calcula el servidor). */
export function ProductoEstrella({ deHoy }: { deHoy: Vendido[] }) {
  const perfil = usePerfil()
  const [periodo, setPeriodo] = useState<Periodo>('hoy')
  const [pedido, setPedido] = useState<{ periodo: Periodo; lista: Vendido[] | null } | null>(null)
  const [todos, setTodos] = useState(false)

  useEffect(() => {
    if (periodo === 'hoy') return
    let vivo = true
    const { desde, hasta } = rangoDe(periodo, diaBogota(), { desde: '', hasta: '' })
    api.reportes(desde, hasta)
      .then(r => { if (vivo) setPedido({ periodo, lista: r.porSabor }) })
      .catch(() => { if (vivo) setPedido({ periodo, lista: null }) })
    return () => { vivo = false }
  }, [periodo])

  const cargando = periodo !== 'hoy' && pedido?.periodo !== periodo
  const sinSenal = periodo !== 'hoy' && !cargando && !pedido?.lista
  const { lista, unidades, masDeja } = estrellaDe(periodo === 'hoy' ? deHoy : cargando ? [] : pedido?.lista ?? [])
  const primero = lista[0]

  return (
    <div className="list">
      <h3><Icono nombre="trofeo" /> Tu {palabraItem(perfil)} estrella</h3>
      <div className="chips izq">
        {(Object.keys(PERIODOS) as Periodo[]).map(p => (
          <button type="button" key={p} className={periodo === p ? 'on' : ''} onClick={() => setPeriodo(p)}>{PERIODOS[p]}</button>
        ))}
      </div>
      {cargando && <p className="mut">Sacando la cuenta…</p>}
      {sinSenal && <p className="mut">Para ver la semana y el mes necesitas señal.</p>}
      {!cargando && !sinSenal && !primero && <p className="mut">Todavía no hay ventas {periodo === 'hoy' ? 'hoy' : 'en este periodo'}.</p>}
      {primero && (
        <>
          <div className="estrella">
            <b className="estrella-nombre"><Icono nombre="estrella" tam={24} /> {primero.sabor}</b>
            <span>
              {primero.unidades} vendido{primero.unidades === 1 ? '' : 's'}
              {primero.ingresos !== undefined && <> · {pesos(primero.ingresos)}</>}
            </span>
          </div>
          {lista.slice(0, todos ? lista.length : VISIBLES).map((v, i) => (
            <div className="sabor-fila" key={v.sabor}>
              <span className="rank">{i + 1}</span>
              <div className="sabor-info">
                <div className="sabor-cabeza"><b>{v.sabor}</b><b>{v.unidades} u.</b></div>
                <div className="estrella-barra"><span style={{ width: Math.round(v.unidades / primero.unidades * 100) + '%' }} /></div>
                <div className="sabor-pie">
                  <span className="mut">
                    {Math.round(v.unidades / unidades * 100)}% de lo vendido
                    {v.ganancia !== undefined && <> · te dejó {pesos(v.ganancia)}</>}
                  </span>
                </div>
              </div>
            </div>
          ))}
          {lista.length > VISIBLES && (
            <button type="button" className="link" onClick={() => setTodos(x => !x)}>{todos ? 'Ver menos' : 'Ver los ' + lista.length}</button>
          )}
          {masDeja && <p className="mut">El que más plata te deja: <b>{masDeja.sabor}</b> ({pesos(masDeja.ganancia!)}).</p>}
        </>
      )}
    </div>
  )
}
