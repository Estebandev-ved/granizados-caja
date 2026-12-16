import { pesos } from '../formato'
import { premioGordo } from '../premios'
import type { PremiosDia } from '../tipos'
import { Personaje } from './Personaje'
import { usePalabras } from '../perfil'
import { Icono } from './Icono'

/** Lo que Sofía le dice al trabajador según qué tan cerca está del próximo premio. */
function mensaje(p: PremiosDia, alcanzados: number): string {
  const { siguiente, vendidas } = p
  const hayGordo = premioGordo(p) !== null
  if (!siguiente) return hayGordo ? '¡Ganaste el premio gordo! Eres una máquina.' : '¡Llegaste al premio máximo del día! Eres una máquina.'
  const faltan = siguiente.granizados - vendidas
  const previo = alcanzados > 0 ? p.escalones[alcanzados - 1].granizados : 0
  const avance = (vendidas - previo) / (siguiente.granizados - previo)
  // El último escalón es el premio gordo: se le dice así para que se note
  const cual = hayGordo && siguiente.granizados === premioGordo(p)?.granizados ? 'el premio gordo de ' + pesos(siguiente.total) : pesos(siguiente.total)
  if (vendidas === 0) return `Con tu primer granizado arranca la barra. ¡Vamos por ${pesos(siguiente.total)}!`
  if (faltan === 1) return `¡Solo 1 más y ganas ${cual}!`
  if (avance >= 0.6 || faltan <= 3) return `¡Ya casi! ${faltan} más y ganas ${cual}`
  if (p.premio > 0 && cual === pesos(siguiente.total)) return `Ya llevas ${pesos(p.premio)}. Faltan ${faltan} para ${cual}`
  return `Faltan ${faltan} para ganar ${cual}`
}

/**
 * La barra de premios del trabajador: se llena con cada granizado, cada escalón es un círculo que se prende al llegar,
 * el próximo late para llamar la atención y Sofía le dice qué tan cerca está.
 */
export function BarraPremios({ premios, compacta = false, onGordo }: {
  premios: PremiosDia
  /** En Vender: más bajita (sin Sofía), para que los sabores queden a la mano. */
  compacta?: boolean
  /** Al tocar el trofeo del último escalón (el premio gordo). */
  onGordo?: () => void
}) {
  const pal = usePalabras()
  const { escalones, vendidas, premio, siguiente } = premios
  if (!escalones.length) return null

  const n = escalones.length
  const alcanzados = escalones.filter(e => vendidas >= e.granizados).length
  // Cada escalón ocupa el mismo tramo de la barra, así cada granizado se nota
  const previo = alcanzados > 0 ? escalones[alcanzados - 1].granizados : 0
  const tramo = siguiente ? Math.min(1, Math.max(0, (vendidas - previo) / (siguiente.granizados - previo))) : 0
  // Los primeros granizados de cada tramo se notan más (se llena rápido y luego va al ritmo real): así cada venta se siente
  const pct = siguiente ? Math.max(vendidas > 0 ? 4 : 0, Math.round((alcanzados + Math.pow(tramo, 0.7)) / n * 100)) : 100
  // A 3 o menos del próximo premio la barra «se calienta»
  const caliente = !!siguiente && vendidas > 0 && siguiente.granizados - vendidas <= 3

  return (
    <div className={'premios' + (siguiente ? '' : ' completo') + (caliente ? ' caliente' : '') + (compacta ? ' compacta' : '')} role="progressbar" aria-valuemin={0}
      aria-valuemax={escalones[n - 1].granizados} aria-valuenow={vendidas}
      aria-label={pal(`${vendidas} granizados vendidos, premio de hoy ${pesos(premio)}`)}>
      <div className="premios-cabeza">
        <div>
          <span className="premios-etiqueta">{premios.diaPromo ? 'Tu premio · día de promo' : 'Tu premio de hoy'}</span>
          <b className="premios-monto">{pesos(premio)}</b>
        </div>
        {compacta
          ? <p className="premios-msj">{pal(mensaje(premios, alcanzados))}</p>
          : <span className="premios-conteo">{vendidas} vendido{vendidas === 1 ? '' : 's'}</span>}
      </div>
      <div className="premios-pista">
        <div className="premios-relleno" style={{ width: pct + '%' }} />
        {vendidas > 0 && (
          <span className="premios-llama" style={{ left: pct + '%' }} aria-hidden="true">
            {/* Con cada venta cambia la `key` y la llama pega un salto */}
            <i key={vendidas}><Icono nombre={siguiente ? 'fuego' : 'estrella'} tam={18} /></i>
          </span>
        )}
        {escalones.map((e, i) => {
          const alcanzado = vendidas >= e.granizados
          return (
            <span key={'m' + e.granizados} className={'premios-hito-monto' + (alcanzado ? ' on' : i === alcanzados ? ' sig' : '')}
              style={{ left: ((i + 1) / n * 100) + '%' }} aria-hidden="true">{pesos(e.total)}</span>
          )
        })}
        {escalones.map((e, i) => {
          const alcanzado = vendidas >= e.granizados
          const proximo = !alcanzado && i === alcanzados
          const clase = 'premios-hito' + (alcanzado ? ' on' : '') + (proximo ? ' sig' : '')
          if (n >= 2 && i === n - 1) {
            const pos = { left: ((i + 1) / n * 100) + '%' }
            return onGordo
              ? <button key={e.granizados} type="button" className={clase + ' gordo'} style={pos} onClick={onGordo} aria-label={`Premio gordo: ${pesos(e.total)} a los ${e.granizados} granizados`}><Icono nombre="trofeo" tam={16} /></button>
              : <span key={e.granizados} className={clase + ' gordo'} style={pos} aria-hidden="true"><Icono nombre="trofeo" tam={16} /></span>
          }
          return (
            <span key={e.granizados} className={'premios-hito' + (alcanzado ? ' on' : '') + (proximo ? ' sig' : '')}
              style={{ left: ((i + 1) / n * 100) + '%' }} aria-hidden="true">
              {alcanzado ? '✓' : e.granizados}
            </span>
          )
        })}
      </div>
      {!compacta && (
        <div className="premios-pie">
          <Personaje nombre="sofia" libre />
          <p>{pal(mensaje(premios, alcanzados))}</p>
        </div>
      )}
    </div>
  )
}
