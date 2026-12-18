import { usePerfil } from '../perfil'
import { LogoNoma } from './LogoNoma'
import { Monograma } from './Monograma'

/** Logo y nombre de la plataforma. */
export function Marca({ compacta = false }: { compacta?: boolean }) {
  const perfil = usePerfil()
  const { nombre } = perfil
  // Con nombre propio, el negocio es el protagonista: su logo (o monograma) y nombre. Sin él, la marca de la plataforma.
  if (nombre) {
    return (
      <div className={'marca' + (compacta ? ' compacta' : '')}>
        <Monograma perfil={perfil} />
        <div><b className="marca-negocio">{nombre}</b></div>
      </div>
    )
  }
  return (
    <div className={'marca' + (compacta ? ' compacta' : '')}>
      <LogoNoma tamano={compacta ? 22 : 56} />
      <div>
        <b>Neto+</b>
        <span>por Antigravity</span>
      </div>
    </div>
  )
}
