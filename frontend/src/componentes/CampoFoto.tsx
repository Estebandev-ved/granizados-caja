import { useState } from 'react'
import { prepararFoto, useFoto } from '../fotos'
import { Icono } from './Icono'
import type { Producto } from '../tipos'

/** `nueva`: lo que se va a guardar con el producto. undefined = sin cambios, null = quitar la foto, texto = la nueva. */
export function CampoFoto({ producto, nueva, onCambio }: {
  producto: Producto | null
  nueva: string | null | undefined
  onCambio: (imagen: string | null | undefined) => void
}) {
  const actual = useFoto(producto?.id ?? 0, producto?.foto)
  const [error, setError] = useState('')
  const ver = nueva === undefined ? actual : nueva
  const tiene = nueva === undefined ? !!producto?.foto : nueva !== null

  const escoger = async (archivo: File) => {
    setError('')
    try { onCambio(await prepararFoto(archivo)) } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo leer la foto') }
  }

  return (
    <div className="campo-foto">
      <span className="campo-foto-vista" aria-hidden="true">
        {ver ? <img src={ver} alt="" /> : <Icono nombre="imagen" tam={26} />}
      </span>
      <div>
        <label className="campo-foto-boton">
          {tiene ? 'Cambiar foto' : 'Ponerle foto'}
          <input type="file" accept="image/*"
            onChange={e => { const a = e.target.files?.[0]; e.target.value = ''; if (a) void escoger(a) }} />
        </label>
        {tiene && <button type="button" className="link" onClick={() => onCambio(producto?.foto ? null : undefined)}>Quitar foto</button>}
        {error && <p className="aviso">{error}</p>}
      </div>
    </div>
  )
}
