import { COLOR_VEREDICTO } from '../calle'
import type { VeredictoLugar } from '../tipos'

/** El punto de color de un lugar de la calle (bueno, regular, malo o sin datos). */
export function PuntoVeredicto({ v }: { v: VeredictoLugar }) {
  return <i className="punto-veredicto" style={{ background: 'var(' + COLOR_VEREDICTO[v] + ')' }} aria-hidden="true" />
}
