import { useEffect, useState } from 'react'
import { api } from '../api'
import { pesos } from '../formato'
import { lecturaDeMesas, mesasConDatos } from '../mesas'
import { usePerfil } from '../perfil'
import type { DatosMesa, ResumenMesas } from '../tipos'
import { Icono } from './Icono'

/**
 * Reportes → Mesas: cuánto dejó cada mesa en el periodo, cuál es la mejor, cuánto gasta cada cuenta y qué se pide más.
 * Pide sus propios números al servidor (necesita señal); las mesas sin ventas salen en cero.
 */
export function ReporteMesas({ desde, hasta }: { desde: string; hasta: string }) {
  const perfil = usePerfil()
  const [datos, setDatos] = useState<ResumenMesas | null>(null)
  const [cargado, setCargado] = useState('')
  const [error, setError] = useState(false)
  const [abierta, setAbierta] = useState<string | null>(null)
  const clave = desde + '/' + hasta

  useEffect(() => {
    let vivo = true
    api.mesas(desde, hasta)
      .then(r => { if (vivo) { setDatos(r); setError(false); setCargado(clave) } })
      .catch(() => { if (vivo) { setDatos(null); setError(true); setCargado(clave) } })
    return () => { vivo = false }
  }, [desde, hasta, clave])

  if (cargado !== clave) return <section className="bloque"><h2><Icono nombre="casa" /> Mesas</h2><p className="mut">Cargando las mesas…</p></section>
  if (error || !datos) return <section className="bloque"><h2><Icono nombre="casa" /> Mesas</h2><p className="mut">No pude cargar las mesas. Revisa la señal.</p></section>

  const mesas = mesasConDatos(datos, perfil.mesas ?? [])
  const maximo = Math.max(1, ...mesas.map(m => m.total))
  const frases = lecturaDeMesas(datos)

  return (
    <section className="bloque">
      <h2><Icono nombre="casa" /> Mesas</h2>
      {datos.mesas.length === 0 && !datos.sinMesa && <p className="mut">Todavía no hay ventas con mesa en este periodo. Toca una mesa en Vender y anota lo que piden.</p>}
      {datos.mesas.length > 0 && (
        <>
          <div className="mesas-resumen">
            <div><small>En mesas</small><b>{pesos(datos.total)}</b></div>
            <div><small>Cuentas</small><b>{datos.cuentas}</b></div>
            <div><small>Cada cuenta deja</small><b>{pesos(datos.ticket)}</b></div>
          </div>
          <ol className="mesas-lista">
            {mesas.map((m, i) => (
              <li key={m.nombre} className={m.total === 0 ? 'sin-ventas' : ''}>
                <button type="button" className="mesa-fila" aria-expanded={abierta === m.nombre} onClick={() => setAbierta(abierta === m.nombre ? null : m.nombre)}>
                  <span className="mesa-nombre">
                    {m.total > 0 && <span className="rank">{i + 1}</span>}
                    <b>{m.nombre}</b>
                    {datos.mejor === m.nombre && <em className="mesa-sello">La que más deja</em>}
                    {datos.menor === m.nombre && <em className="mesa-sello baja">La que menos</em>}
                  </span>
                  <span className="mesa-total">{m.total > 0 ? pesos(m.total) : 'Sin ventas'}</span>
                  <span className="mesa-barra" aria-hidden="true"><i style={{ width: Math.round(m.total * 100 / maximo) + '%' }} /></span>
                </button>
                {abierta === m.nombre && <DetalleMesa m={m} />}
              </li>
            ))}
          </ol>
        </>
      )}
      {datos.sinMesa && (
        <p className="mut mesa-aparte">Sin mesa (mostrador, para llevar): {pesos(datos.sinMesa.total)} en {datos.sinMesa.cuentas} {datos.sinMesa.cuentas === 1 ? 'venta' : 'ventas'}. No cuenta en las mesas.</p>
      )}
      {datos.masPedidos.length > 0 && (
        <>
          <h3 className="mesa-sub">Lo que más se pide</h3>
          <ol className="mesa-platos">
            {datos.masPedidos.map(p => <li key={p.nombre}><span>{p.nombre}</span><b>{p.unidades}</b><small>{pesos(p.total)}</small></li>)}
          </ol>
        </>
      )}
      {frases.length > 0 && <ul className="mesa-lectura">{frases.map(f => <li key={f}>{f}</li>)}</ul>}
    </section>
  )
}

function DetalleMesa({ m }: { m: DatosMesa }) {
  if (m.total === 0) return <p className="mut mesa-detalle">En este periodo nadie se sentó aquí.</p>
  return (
    <div className="mesa-detalle">
      <div className="mesas-resumen chico">
        <div><small>Cuentas</small><b>{m.cuentas}</b></div>
        <div><small>Cada cuenta</small><b>{pesos(m.ticket)}</b></div>
        <div><small>Te deja</small><b>{pesos(m.ganancia)}</b></div>
      </div>
      <p className="mut">{m.porcentaje} % de lo vendido en mesas · {m.unidades} {m.unidades === 1 ? 'pedido' : 'pedidos'}</p>
      {m.platos.length > 0 && (
        <ol className="mesa-platos">
          {m.platos.map(p => <li key={p.nombre}><span>{p.nombre}</span><b>{p.unidades}</b><small>{pesos(p.total)}</small></li>)}
        </ol>
      )}
    </div>
  )
}
