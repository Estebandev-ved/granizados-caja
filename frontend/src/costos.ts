/**
 * Las cuentas de «Sacar mis costos»: cuánto se va en materiales, cuánto vale el tiempo, cuánto le toca de los gastos
 * del mes a cada venta y a qué precio conviene vender. Todo se calcula en el celular.
 */
import type { Rubro } from './perfil'

export interface Material {
  nombre: string
  /** Lo que costó el paquete, el frasco o la libra. */
  precio: number
  /** Para cuántas veces alcanza. */
  rinde: number
}

/** Lo que se pregunta una sola vez y vale para todos los productos. */
export interface DatosNegocio {
  /** Lo que quiere ganar al mes por su trabajo. */
  ganarMes: number
  horasSemana: number
  arriendo: number
  servicios: number
  otros: number
  /** Cuántas ventas hace al mes, entre todo. */
  ventasMes: number
}

export const SIN_DATOS: DatosNegocio = { ganarMes: 0, horasSemana: 0, arriendo: 0, servicios: 0, otros: 0, ventasMes: 0 }

/** Semanas que tiene un mes, en promedio. */
const SEMANAS_MES = 4.33
/** Lo que se deja de más para imprevistos y para crecer. */
export const MARGEN = 0.2

export const costoPorUso = (m: Material): number => (m.precio > 0 && m.rinde > 0 ? m.precio / m.rinde : 0)

export const costoMateriales = (lista: readonly Material[]): number =>
  Math.round(lista.reduce((a, m) => a + costoPorUso(m), 0))

export const fijosDelMes = (d: DatosNegocio): number => d.arriendo + d.servicios + d.otros

/** Lo que le toca de arriendo, luz… a cada venta. */
export const parteDeFijos = (d: DatosNegocio): number =>
  d.ventasMes > 0 ? Math.round(fijosDelMes(d) / d.ventasMes) : 0

export const valorHora = (d: DatosNegocio): number =>
  d.horasSemana > 0 ? Math.round(d.ganarMes / (d.horasSemana * SEMANAS_MES)) : 0

export const valorTiempo = (d: DatosNegocio, minutos: number): number =>
  Math.round(valorHora(d) * Math.max(0, minutos) / 60)

export interface Cuentas {
  materiales: number
  /** Su tiempo (0 si lo hace otra persona: a esa se le paga con el porcentaje). */
  tiempo: number
  fijos: number
  /** Lo que se le paga a quien lo hace, con el precio de ahora. */
  comision: number
  /** Precio para cubrir todo y dejar el margen. null = con ese porcentaje no hay precio que alcance. */
  sugerido: number | null
  /** Con el precio de ahora, lo que queda después de materiales, gastos y comisión. */
  queda: number
  /** Eso mismo dicho por hora de trabajo (0 si no se sabe cuánto demora o lo hace otra persona). */
  porHora: number
  veredicto: 'pierde' | 'poco' | 'bien'
}

const redondearArriba = (n: number) => Math.ceil(n / 500) * 500

/** `pct` = porcentaje que se le paga a otra persona por hacerlo; 0 = lo hace el dueño. */
export function sacarCuentas(materiales: number, minutos: number, precio: number, d: DatosNegocio, pct = 0): Cuentas {
  const fijos = parteDeFijos(d)
  const tiempo = pct > 0 ? 0 : valorTiempo(d, minutos)
  const comision = Math.round(precio * pct / 100)
  const resto = 1 - pct / 100 - MARGEN
  const sugerido = pct > 0
    ? (resto > 0 && materiales + fijos > 0 ? redondearArriba((materiales + fijos) / resto) : null)
    : materiales + tiempo + fijos > 0 ? redondearArriba((materiales + tiempo + fijos) * (1 + MARGEN)) : null
  const queda = precio - materiales - fijos - comision
  const porHora = pct === 0 && minutos > 0 ? Math.round(queda * 60 / minutos) : 0
  return {
    materiales, tiempo, fijos, comision, sugerido, queda, porHora,
    veredicto: queda <= 0 ? 'pierde' : queda < tiempo || (pct > 0 && queda < precio * MARGEN) ? 'poco' : 'bien',
  }
}

export interface GuiaCosto {
  /** Ejemplo de cómo se reparte un material, en palabras de ese negocio. */
  ejemplo: string
  /** Materiales que casi siempre se usan, para no escribirlos. */
  materiales: string[]
}

export const GUIA_COSTO: Record<Rubro, GuiaCosto> = {
  belleza: { ejemplo: 'Un esmalte de $18.000 que alcanza para 30 manos: cada una gasta $600.', materiales: ['Esmalte', 'Base', 'Brillo', 'Removedor', 'Algodón', 'Lima', 'Guantes', 'Toallas'] },
  cafe: { ejemplo: 'Una libra de café de $25.000 que da 50 tintos: cada tinto gasta $500.', materiales: ['Café', 'Leche', 'Azúcar', 'Vaso', 'Mezclador', 'Servilleta'] },
  comida: { ejemplo: 'Un paquete de 50 salchichas de $60.000: cada perro gasta $1.200.', materiales: ['Pan', 'Carne', 'Aceite', 'Salsas', 'Empaque', 'Servilleta'] },
  artesanias: { ejemplo: 'Un ovillo de $12.000 que alcanza para 3 gorros: cada gorro gasta $4.000.', materiales: ['Hilo o lana', 'Relleno', 'Accesorios', 'Empaque', 'Etiqueta'] },
  tienda: { ejemplo: 'Si compras 10 camisetas por $180.000, cada una te cuesta $18.000.', materiales: ['Lo que pagaste por él', 'Bolsa', 'Etiqueta', 'Envío'] },
  granizados: { ejemplo: 'Un paquete de 100 pitillos de $8.000: cada uno gasta $80.', materiales: ['Sachet', 'Pitillo', 'Etiqueta'] },
  otro: { ejemplo: 'Un paquete de 100 bolsas de $8.000: cada venta gasta $80.', materiales: ['Materia prima', 'Empaque', 'Etiqueta'] },
}

/** Lo que este celular se acuerda, para no volver a escribirlo. */
export interface Recordado {
  negocio: DatosNegocio
  /** Por id de producto. */
  productos: Record<number, { materiales: Material[]; minutos: number }>
}

export function leerRecordado(texto: string | null | undefined): Recordado {
  const vacio: Recordado = { negocio: SIN_DATOS, productos: {} }
  if (!texto) return vacio
  try {
    const j = JSON.parse(texto) as Partial<Recordado>
    return { negocio: { ...SIN_DATOS, ...j.negocio }, productos: j.productos ?? {} }
  } catch {
    return vacio
  }
}
