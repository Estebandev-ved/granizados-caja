import { useEffect, useState } from 'react'
import { sesion } from '../api'
import { fasePlan, textoPorVencer } from '../suscripcion'
import { Personaje } from './Personaje'

/**
 * Lo que ve el dueño cuando se le acaba la prueba (o el mes pagado). El pago NO se hace aquí: la caja solo
 * lo manda al panel de Antigravity, que es donde está la pasarela (Efipay).
 * - Faltan pocos días (de la prueba, o de un plan que renueva a mano): una franja que avisa y lleva a pagar. No tapa nada.
 * - Ya venció: una tarjeta grande arriba. Sigue pudiendo mirar todo; el servidor no deja registrar movimientos.
 * - Al trabajador (`equipoBloqueado`), cuando el servidor no deja subir lo que vendió: que le avise al dueño. No paga él.
 */
export function AvisoSuscripcion({ equipoBloqueado = false }: { equipoBloqueado?: boolean }) {
  // La fecha corre aunque la app quede abierta todo el día: se vuelve a mirar cada minuto.
  const [ahora, setAhora] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setAhora(new Date()), 60_000)
    return () => window.clearInterval(id)
  }, [])

  if (equipoBloqueado) {
    return (
      <div className="meta-envoltorio">
        <div className="aviso-plan vencida" role="alert">
          <div className="aviso-plan-cabeza">
            <Personaje nombre="nova" />
            <div className="aviso-plan-txt">
              <b>El plan del negocio venció</b>
              <small>Avísale al dueño para que lo renueve. Lo que vendas queda pendiente en este celular y se sube cuando renueve.</small>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const f = fasePlan(sesion.plan, ahora)
  if (f.fase === 'normal') return null

  const pagar = f.renovar && (
    <a className="aviso-plan-pagar" href={f.renovar} target="_blank" rel="noopener noreferrer">
      {f.fase === 'vencida' ? 'Pagar mi plan' : f.prueba ? 'Elegir mi plan' : 'Renovar'}
    </a>
  )

  if (f.fase === 'por-vencer') {
    const t = textoPorVencer(f)
    return (
      <div className="meta-envoltorio">
        <div className="aviso-plan por-vencer" role="status">
          <div className="aviso-plan-txt"><b>{t.titulo}</b><small>{t.detalle}</small></div>
          {pagar}
        </div>
      </div>
    )
  }

  return (
    <div className="meta-envoltorio">
      <div className="aviso-plan vencida" role="alert">
        <div className="aviso-plan-cabeza">
          <Personaje nombre="nova" />
          <div className="aviso-plan-txt">
            <b>{f.prueba ? 'Se acabó tu prueba gratis' : 'Tu plan venció'}</b>
            <small>
              Tus ventas y tus números están a salvo y los puedes mirar. Para volver a registrar ventas, paga tu plan
              {f.renovar ? ' en tu panel (te toma un par de minutos).' : ': entra a tu panel de Antigravity → Suscripción.'}
            </small>
          </div>
        </div>
        <div className="aviso-plan-botones">
          {pagar}
          <button type="button" className="ghost" onClick={() => sesion.cerrar()}>Ya pagué, entrar de nuevo</button>
        </div>
        <small className="aviso-plan-nota">
          Lo que vendas sin poder guardarlo queda pendiente en este celular y se sube cuando renueves.
        </small>
      </div>
    </div>
  )
}
