import { useLogo } from '../logo'
import { iniciales, type Perfil } from '../perfil'

/** La cara del negocio: su logo si lo puso, o sus iniciales. */
export function Monograma({ perfil, grande = false }: { perfil: Perfil; grande?: boolean }) {
  const logo = useLogo(perfil.logo)
  const clase = 'monograma' + (grande ? ' grande' : '')
  if (logo) return <img className={clase + ' con-logo'} src={logo} alt="" />
  return <span className={clase} aria-hidden="true">{iniciales(perfil.nombre || 'Mi negocio')}</span>
}
