import { useEffect, useState } from 'react'
import { api, type Arranque } from '../api'
import { cargarCola } from '../cola'
import { fechaCorta } from '../reportes'
import { Icono } from './Icono'
import { Sheet } from './Sheet'

/** Lo que este celular recuerda de lo ensayado: la base guardada, lo recién subido, la carga y los avisos del día. */
const RASTROS = ['gz_estado', 'gz_confirmadas', 'gz_carga', 'gz_gastos_recientes', 'gz_meta_celebrada', 'gz_premio_gordo']

function olvidarRastros() {
  try {
    Object.keys(localStorage).filter(k => RASTROS.some(r => k === r || k.startsWith(r + ':'))).forEach(k => localStorage.removeItem(k))
  } catch { /* sin storage no hay nada que olvidar */ }
}

/**
 * «Arrancar en limpio»: borra las pruebas antes de empezar de verdad. La fila solo sale cuando el servidor dice que se
 * puede (un negocio con menos de dos semanas de ventas), hay que escribir BORRAR y después responder «¿Estás seguro?».
 */
export function ArranqueLimpio({ avisar }: { avisar: (m: string) => void }) {
  const [situacion, setSituacion] = useState<Arranque | null>(null)
  const [abierto, setAbierto] = useState(false)
  const [palabra, setPalabra] = useState('')
  const [seguro, setSeguro] = useState(false) // el segundo paso: «¿Estás seguro?»
  const [borrando, setBorrando] = useState(false)

  useEffect(() => { api.arranque().then(setSituacion).catch(() => { /* sin señal: no se ofrece */ }) }, [])

  if (!situacion?.disponible) return null

  const borrar = async () => {
    setBorrando(true)
    try {
      if ((await cargarCola()).length) {
        avisar('@alerta Todavía hay cosas sin subir. Espera a que diga «al día» y vuelve a intentarlo.')
        return
      }
      await api.arrancarEnLimpio(palabra)
      olvidarRastros()
      window.location.reload()
    } catch (e) {
      avisar('@alerta ' + (e instanceof Error ? e.message : 'No se pudo borrar'))
    } finally {
      setBorrando(false)
    }
  }

  return (
    <>
      <button type="button" className="aj-fila clic" onClick={() => { setPalabra(''); setSeguro(false); setAbierto(true) }}>
        <span className="config-icono"><Icono nombre="limpiar" /></span>
        <span className="menu-texto"><b>Arrancar en limpio</b><small>Borra las pruebas antes de empezar de verdad</small></span>
        <span className="chevron" aria-hidden="true">›</span>
      </button>
      <Sheet abierto={abierto} onCerrar={() => setAbierto(false)}>
        {abierto && (seguro ? (
          <div>
            <h2><Icono nombre="alerta" /> ¿Estás seguro?</h2>
            <p><b>Se borrará todo lo que anotaste</b>{situacion.ventas ? ', incluidas las ventas (' + situacion.ventas + ')' : ''}. No se puede deshacer.</p>
            <div className="acciones">
              {/* El «No» queda donde estaba el botón anterior: un doble toque no puede borrar nada */}
              <button type="button" className="big primario" disabled={borrando} onClick={() => setAbierto(false)}>No, no borrar</button>
              <button type="button" className="big peligro" disabled={borrando} onClick={() => void borrar()}>
                {borrando ? 'Borrando…' : 'Sí, borrar todo'}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={e => { e.preventDefault(); if (palabra.trim().toUpperCase() === 'BORRAR') setSeguro(true) }}>
            <h2>Arrancar en limpio</h2>
            <p><b>Se borra para siempre:</b> las ventas{situacion.ventas ? ' (' + situacion.ventas + ')' : ''}, los gastos, los cierres de caja, la plata contada y lo demás que anotaste probando.</p>
            <p><b>Se queda:</b> tus productos, precios, ajustes y equipo. Lo que vendiste en las pruebas vuelve al inventario.</p>
            <p className="mut">Después cuenta tu inventario y tu plata. Si quieres guardar una copia, bájala antes en Reportes.
              {situacion.hasta && ' Esto solo se puede hasta el ' + fechaCorta(situacion.hasta) + '.'}</p>
            <div className="campo">
              <label htmlFor="arranque-palabra">Escribe BORRAR para confirmar</label>
              <input id="arranque-palabra" value={palabra} autoComplete="off" autoCapitalize="characters" spellCheck={false}
                onChange={e => setPalabra(e.target.value)} />
            </div>
            <div className="acciones">
              <button type="submit" className="big peligro" disabled={palabra.trim().toUpperCase() !== 'BORRAR'}>
                Borrar las pruebas
              </button>
              <button type="button" className="big ghost" onClick={() => setAbierto(false)}>Cancelar</button>
            </div>
          </form>
        ))}
      </Sheet>
    </>
  )
}
