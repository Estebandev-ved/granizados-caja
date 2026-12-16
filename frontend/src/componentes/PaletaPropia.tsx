import { useState } from 'react'
import { FONDOS, PALETAS, contrasteConBlanco, esHex, fondoValido, marcaValida } from '../paleta'
import { Icono } from './Icono'

/**
 * «Los colores de mi marca»: el negocio pone su color principal y, si quiere, un fondo suave. Se prueba aquí mismo en
 * la muestra de abajo y se aplica a toda la caja al guardar el perfil.
 */
export function PaletaPropia({ marca, fondo, onCambio }: {
  marca?: string
  fondo?: string
  onCambio: (c: { marca?: string; fondo?: string }) => void
}) {
  const [abierto, setAbierto] = useState(!!marca || !!fondo)
  const [borrador, setBorrador] = useState(marca ?? '#41140e')
  const demasiadoClaro = esHex(borrador) && !marcaValida(borrador)
  const elegirMarca = (h: string) => {
    setBorrador(h)
    if (marcaValida(h)) onCambio({ marca: marcaValida(h), fondo })
  }
  const quitar = () => { setAbierto(false); onCambio({ marca: undefined, fondo: undefined }) }

  if (!abierto) {
    return (
      <button type="button" className="link paleta-abrir" onClick={() => { setAbierto(true); if (!marca) onCambio({ marca: marcaValida(borrador), fondo }) }}>
        <Icono nombre="paleta" tam={16} /> Usar los colores de mi marca
      </button>
    )
  }
  return (
    <div className="paleta-propia">
      <span className="campo-etiqueta">Los colores de tu marca</span>
      <div className="chips izq" aria-label="Paletas listas">
        {PALETAS.map(p => (
          <button type="button" key={p.nombre} className={marca === p.marca && fondo === p.fondo ? 'on' : ''}
            onClick={() => { setBorrador(p.marca); onCambio({ marca: p.marca, fondo: p.fondo }) }}>
            <span className="paleta-punto" style={{ background: p.marca }} /><span className="paleta-punto" style={{ background: p.fondo }} /> {p.nombre}
          </button>
        ))}
      </div>
      <label className="paleta-fila">
        <span>Color principal</span>
        <input type="color" aria-label="Color principal" value={esHex(borrador) ? borrador : '#41140e'} onChange={e => elegirMarca(e.target.value)} />
        <code>{borrador.toUpperCase()}</code>
      </label>
      {demasiadoClaro && (
        <p className="aviso">Ese color es muy claro para los botones (el texto blanco no se lee). Escoge uno más oscuro y usa el claro de fondo.</p>
      )}
      <div className="paleta-fila">
        <span>Fondo</span>
        <div className="paleta-fondos" role="radiogroup" aria-label="Fondo de la caja">
          <button type="button" role="radio" aria-checked={!fondo} className={!fondo ? 'on' : ''} title="Blanco" aria-label="Blanco"
            style={{ background: '#ffffff' }} onClick={() => onCambio({ marca, fondo: undefined })} />
          {FONDOS.map(f => (
            <button type="button" role="radio" aria-checked={fondo === f.hex} key={f.hex} className={fondo === f.hex ? 'on' : ''}
              title={f.nombre} aria-label={f.nombre} style={{ background: f.hex }} onClick={() => onCambio({ marca, fondo: f.hex })} />
          ))}
          <input type="color" aria-label="Otro fondo" value={fondo ?? '#ffffff'}
            onChange={e => { if (fondoValido(e.target.value)) onCambio({ marca, fondo: e.target.value }) }} />
        </div>
      </div>
      <p className="mut">El fondo se ve con el celular en modo claro; en modo oscuro la caja sigue oscura con tu color principal.</p>
      <div className="paleta-muestra" style={{ background: fondo ?? '#ffffff' }} aria-hidden="true">
        <span style={{ background: marcaValida(borrador) ?? marca ?? '#41140e', color: '#fff' }}>Vender</span>
        <small style={{ color: '#1a1a1a' }}>Así se ve{marca ? ` · contraste ${contrasteConBlanco(marca).toFixed(1)}` : ''}</small>
      </div>
      <button type="button" className="link" onClick={quitar}>Volver a los colores de la caja</button>
    </div>
  )
}
