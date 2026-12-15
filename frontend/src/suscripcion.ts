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
}

export type FasePlan =
  | { fase: 'normal' }
  /**
   * Quedan pocos días de la PRUEBA. Con el plan ya pagado no se avisa aquí: la pasarela cobra un mes por pago y
   * no deja pagar un plan que sigue vigente, así que el botón no llevaría a ningún lado (los avisos de renovación
   * por correo, WhatsApp y panel salen de Antigravity).
   */
  | { fase: 'por-vencer'; dias: number; renovar: string | null }
  | { fase: 'vencida'; renovar: string | null }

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
  if (datos.estado === 'vencido' || (finValido && finValido.getTime() <= ahora.getTime())) return { fase: 'vencida', renovar }

  if (finValido && datos.estado === 'trial') {
    const dias = Math.ceil((finValido.getTime() - ahora.getTime()) / MS_DIA)
    if (dias <= DIAS_DE_AVISO) return { fase: 'por-vencer', dias, renovar }
  }
  return { fase: 'normal' }
}

/** «Te quedan 2 días de prueba», o «termina hoy o mañana» el último día. */
export function textoPorVencer(f: Extract<FasePlan, { fase: 'por-vencer' }>): { titulo: string; detalle: string } {
  return {
    titulo: f.dias <= 1 ? 'Tu prueba gratis termina hoy o mañana' : `Te quedan ${f.dias} días de prueba`,
    detalle: 'Paga tu plan antes y sigues vendiendo sin parar. Tus datos se quedan como están.',
  }
}
