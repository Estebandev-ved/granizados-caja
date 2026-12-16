import { COLORES, type ColorId } from '../perfil'

/** Círculos para escoger el color de la app del negocio. */
/** `actual` null = ninguno de la lista (el negocio usa colores propios). */
export function SelectorColor({ actual, onElegir }: { actual?: ColorId | null; onElegir: (c: ColorId) => void }) {
  const marcado = actual === undefined ? 'rojo' : actual
  return (
    <div className="colores" role="radiogroup" aria-label="Color de tu caja">
      {COLORES.map(c => (
        <button type="button" key={c.id} role="radio" aria-checked={marcado === c.id} aria-label={c.nombre} title={c.nombre}
          className={marcado === c.id ? 'on' : ''} style={{ background: c.muestra }} onClick={() => onElegir(c.id)}>
          {marcado === c.id ? '✓' : ''}
        </button>
      ))}
    </div>
  )
}
