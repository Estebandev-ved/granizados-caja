import { useState } from 'react'
import { prepararLogo, useLogo } from '../logo'
import { iniciales, type Perfil } from '../perfil'

/** `undefined` = no se ha tocado, `null` = quitarlo, texto = el nuevo. Se sube al guardar el perfil. */
export type LogoElegido = string | null | undefined

export function LogoAjustes({ perfil, elegido, onElegir }: { perfil: Perfil; elegido: LogoElegido; onElegir: (l: LogoElegido) => void }) {
  const actual = useLogo(perfil.logo)
  const [error, setError] = useState('')
  const vista = elegido === undefined ? actual : elegido
  const hay = elegido === undefined ? !!perfil.logo : elegido !== null

  return (
    <>
      <span className="campo-etiqueta">Tu logo</span>
      <div className="logo-fila">
        {vista
          ? <img className="monograma grande con-logo" src={vista} alt="Tu logo" />
          : <span className="monograma grande" aria-hidden="true">{iniciales(perfil.nombre || 'Mi negocio')}</span>}
        <label className="link">
          {hay ? 'Cambiar logo' : 'Subir logo'}
          <input type="file" accept="image/*" hidden onChange={async e => {
            const archivo = e.target.files?.[0]
            e.target.value = ''
            if (!archivo) return
            setError('')
            try { onElegir(await prepararLogo(archivo)) }
            catch (err) { setError(err instanceof Error ? err.message : 'No se pudo leer la foto') }
          }} />
        </label>
        {hay && <button type="button" className="link" onClick={() => onElegir(null)}>Quitar</button>}
      </div>
      {error && <p className="campo-nota">{error}</p>}
      <p className="campo-nota">Sale arriba en la app, en tu celular y en el de tu equipo. Se ve mejor una imagen cuadrada.</p>
    </>
  )
}
