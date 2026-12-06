import { useState } from 'react'
import { Icono } from './Icono'

/** Recarga la app desde adentro (la app instalada no tiene botón de recargar): busca versión nueva y vuelve a abrir. */
export function BotonRecargar({ fila = false }: { fila?: boolean }) {
  const [recargando, setRecargando] = useState(false)

  const recargar = async () => {
    setRecargando(true)
    try {
      const registro = await navigator.serviceWorker?.getRegistration()
      await registro?.update()
    } catch {
      /* sin señal: igual se recarga con lo que hay */
    }
    window.location.reload()
  }

  if (fila) {
    return (
      <button type="button" className="aj-fila clic" onClick={() => void recargar()} disabled={recargando}>
        <span className="config-icono"><Icono nombre="refrescar" /></span>
        <span className="menu-texto"><b>{recargando ? 'Recargando…' : 'Buscar actualización'}</b><small>Recarga la app con la última versión</small></span>
        <span className="chevron" aria-hidden="true">›</span>
      </button>
    )
  }

  return (
    <button className="big ghost" onClick={() => void recargar()} disabled={recargando}>
      {recargando ? 'Recargando…' : 'Recargar la app'}
    </button>
  )
}
