import { COLORES, type ColorId } from '../perfil'

/** Círculos para escoger el color de la app del negocio. */
export function SelectorColor({ actual = 'rojo', onElegir }: { actual?: ColorId; onElegir: (c: ColorId) => void }) {
  return (
    <div className="colores" role="radiogroup" aria-label="Color de tu caja">
      {COLORES.map(c => (
        <button type="button" key={c.id} role="radio" aria-checked={actual === c.id} aria-label={c.nombre} title={c.nombre}
          className={actual === c.id ? 'on' : ''} style={{ background: c.muestra }} onClick={() => onElegir(c.id)}>
          {actual === c.id ? '✓' : ''}
        </button>
      ))}
    </div>
  )
}
