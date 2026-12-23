/**
 * En qué punto de su plan está quien entró con la cuenta de Antigravity. Sale del token (sin verificarlo: solo
 * decide qué aviso se muestra; quien bloquea de verdad es el servidor con el mismo estado y la misma fecha).
 */
export interface DatosPlan {
  estado: string | null
  /** Fin de la prueba o del ciclo pagado (ISO-8601). Sin fecha = no vence por fecha. */
  vigenteHasta: string | null
  /** Dónde se paga (pantalla de suscripción del panel). */
  renovar: string | null
  /**
   * El plan pagado se renueva a mano: Antigravity marca a quién avisarle antes de que venza. A quien tiene cobro
   * automático nunca (pagar otra vez sería un segundo cobro). La caja sola no puede saberlo.
   */
  recordarPago?: boolean
  /** La cuenta nunca ha pagado (prueba gratis o plan regalado): solo a ella se le habla de «prueba». */
  prueba?: boolean
}

export type FasePlan =
  | { fase: 'normal' }
  /** Quedan pocos días: de la prueba, o de un plan pagado que se renueva a mano. */
  | { fase: 'por-vencer'; dias: number; prueba: boolean; renovar: string | null }
  | { fase: 'vencida'; prueba: boolean; renovar: string | null }

/** Desde cuántos días antes se empieza a avisar. */
export const DIAS_DE_AVISO = 3
const MS_DIA = 24 * 60 * 60 * 1000

/** Solo se abre un enlace https (o localhost en desarrollo): el token va firmado, pero un enlace raro no se sigue. */
export function enlaceSeguro(url: string | null): string | null {
  if (!url) return null
  try {
    const u = new URL(url)
    const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1'
    return u.protocol === 'https:' || (u.protocol === 'http:' && local) ? u.toString() : null
  } catch { return null }
}

export function fasePlan(datos: DatosPlan | null, ahora: Date = new Date()): FasePlan {
  if (!datos || !datos.estado) return { fase: 'normal' }
  const renovar = enlaceSeguro(datos.renovar)
  const fin = datos.vigenteHasta ? new Date(datos.vigenteHasta) : null
  const finValido = fin && !Number.isNaN(fin.getTime()) ? fin : null

  // El token trae el estado del día en que se entró: si la fecha ya pasó, el plan venció aunque diga «trial» o «activo».
  const prueba = datos.estado === 'trial'
  if (datos.estado === 'vencido' || (finValido && finValido.getTime() <= ahora.getTime())) {
    // Ante la duda (un token sin la marca) se dice «tu plan venció»: a quien ya pagaba no se le habla de prueba.
    return { fase: 'vencida', prueba: prueba || datos.prueba === true, renovar }
  }

  if (finValido && (prueba || (datos.estado === 'activo' && datos.recordarPago))) {
    const dias = Math.ceil((finValido.getTime() - ahora.getTime()) / MS_DIA)
    if (dias <= DIAS_DE_AVISO) return { fase: 'por-vencer', dias, prueba, renovar }
  }
  return { fase: 'normal' }
}

/** «Te quedan 2 días de prueba» o «Tu plan vence en 2 días»; el último día, «hoy o mañana». */
export function textoPorVencer(f: Extract<FasePlan, { fase: 'por-vencer' }>): { titulo: string; detalle: string } {
  const ultimo = f.dias <= 1
  const titulo = f.prueba
    ? ultimo ? 'Tu prueba gratis termina hoy o mañana' : `Te quedan ${f.dias} días de prueba`
    : ultimo ? 'Tu plan vence hoy o mañana' : `Tu plan vence en ${f.dias} días`
  return {
    titulo,
    detalle: `${f.prueba ? 'Paga tu plan' : 'Renuévalo'} antes y sigues vendiendo sin parar. Tus datos se quedan como están.`,
  }
}
