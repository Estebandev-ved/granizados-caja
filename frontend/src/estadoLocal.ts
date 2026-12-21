import { COMPRA_MATERIAL } from './reportes'
import type { Estado, Operacion, ResumenDia } from './tipos'

// Lo que se ve en pantalla = último estado del servidor + lo que el celular hizo y el servidor aún no refleja.
// Así la venta se ve al instante y nunca "desaparece" cuando llega un refresco del servidor.

const ZONA = 'America/Bogota'

export const resumenVacio = (): ResumenDia =>
  ({ total: 0, nequi: 0, efectivo: 0, unidades: 0, porSabor: [], costo: 0, gastos: 0, mermas: 0, ganancia: 0 })

/** "2026-09-25" en hora de Bogotá. */
export function diaBogota(fecha: Date | number = Date.now()): string {
  return new Date(fecha).toLocaleDateString('en-CA', { timeZone: ZONA })
}

export function horaBogota(fecha: Date | number): string {
  return new Date(fecha).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: ZONA })
}

/**
 * @param base         último estado que mandó el servidor (o el guardado en el celular)
 * @param confirmadas  ya subieron pero el estado base todavía no las incluye
 * @param pendientes   todavía en la cola
 *
 * Se aplican en orden: la merma descuenta, el conteo fija el stock y las ventas posteriores se restan encima.
 */
export function estadoVisible(base: Estado | null, confirmadas: readonly Operacion[],
                              pendientes: readonly Operacion[], hoy = diaBogota()): Estado | null {
  if (!base) return null
  const e: Estado = JSON.parse(JSON.stringify(base))
  if (e.dia !== hoy) {
    // El estado guardado es de otro día (app abierta sin señal a medianoche): "hoy" arranca en cero
    e.hoy = resumenVacio()
    e.ultimas = []
    e.dia = hoy
  }
  // Si el servidor ya trae una venta (subió justo mientras se pedía el estado, o se perdió la respuesta), no se suma otra vez
  const yaEnServidor = new Set(base.ultimas.map(u => u.clientUid))
  const nueva = (op: Operacion) => !(op.tipo === 'venta' && yaEnServidor.has(op.clientUid))
  for (const op of confirmadas) if (nueva(op)) aplicar(e, op, hoy, false)
  for (const op of pendientes) if (nueva(op)) aplicar(e, op, hoy, true)
  recalcular(e.hoy)
  return e
}

/** La ganancia siempre sale de la cuenta, así nunca queda desfasada con lo que se ve. */
function recalcular(h: ResumenDia) {
  h.ganancia = h.total - h.costo - h.gastos - h.mermas + (h.ingresos ?? 0) - (h.equipo ?? 0)
}

function aplicar(e: Estado, op: Operacion, hoy: string, pendiente: boolean) {
  switch (op.tipo) {
    case 'entrada': {
      const p = producto(e, op.productoId)
      if (p) p.stock += op.cantidad
      return
    }
    case 'merma': {
      const p = producto(e, op.productoId)
      if (p) {
        p.stock -= op.cantidad
        // La merma resta de la ganancia del día, igual que en el servidor
        if (diaBogota(op.creadaEn) === hoy) e.hoy.mermas += op.cantidad * p.costo
      }
      return
    }
    case 'ajuste': {
      // El conteo manda: lo que se contó es lo que queda, aunque el servidor diga otra cosa
      const p = producto(e, op.productoId)
      if (p) p.stock = op.real
      return
    }
    case 'recepcion': {
      // Llegó el pedido: suma lo que se anotó que llegó y baja el banner
      for (const linea of op.items) {
        if (linea.cantidad <= 0) continue
        const p = producto(e, linea.productoId)
        if (p) p.stock += linea.cantidad
      }
      if (e.pedido?.id === op.pedidoId) e.pedido = null
      return
    }
    case 'gasto':
      // Un gasto de otro día no contamina "hoy"
      // La compra de materiales no baja la ganancia: ya va en el costo de cada venta
      if (diaBogota(op.creadaEn) === hoy && op.categoria !== COMPRA_MATERIAL) e.hoy.gastos += op.monto
      // Pero sí cuenta en el mes si es de este mes (para los topes de gasto)
      if (e.gastosMes && diaBogota(op.creadaEn).slice(0, 7) === hoy.slice(0, 7)) {
        e.gastosMes[op.categoria] = (e.gastosMes[op.categoria] ?? 0) + op.monto
      }
      return
    case 'arqueo':
      // El cierre no mueve ni el stock ni el total: solo se sube
      return
    case 'salidaInicio':
    case 'salidaFin':
      // Las salidas a la calle no mueven nada en pantalla: solo se suben
      return
    case 'venta':
      aplicarVenta(e, op, hoy, pendiente)
  }
}

function producto(e: Estado, id: number) {
  return e.productos.find(x => x.id === id)
}

/**
 * Lo que se le descuenta a un trabajador por tomarse `cantidad`: los que le quedan gratis hoy no se cobran y el resto
 * va al precio de venta (misma cuenta que hace el servidor).
 */
export function cargoConsumo(precio: number, cantidad: number, gratis: number, consumidos: number): number {
  const sinCosto = Math.min(Math.max(0, gratis - consumidos), cantidad)
  return precio * (cantidad - sinCosto)
}

function sumarSabor(lista: { sabor: string; unidades: number }[], sabor: string, unidades: number) {
  const fila = lista.find(s => s.sabor === sabor)
  if (fila) fila.unidades += unidades
  else lista.push({ sabor, unidades })
}

function aplicarVenta(e: Estado, op: Extract<Operacion, { tipo: 'venta' }>, hoy: string, pendiente: boolean) {
  const p = producto(e, op.productoId)
  if (!p) return
  if (!p.sinInventario) p.stock -= op.cantidad // lo que se prepara al momento no se cuenta
  if (diaBogota(op.creadaEn) !== hoy) return

  if (op.metodo === 'CONSUMO') {
    // Se lo tomó el trabajador: sale de su carga, pero no es una venta ni entra plata
    const cargo = cargoConsumo(p.precio, op.cantidad, e.premios?.gratis ?? 1, e.premios?.consumidos ?? 0)
    if (e.premios) {
      e.premios.consumidos = (e.premios.consumidos ?? 0) + op.cantidad
      e.premios.descuento = (e.premios.descuento ?? 0) + cargo
    }
    sumarSabor(e.hoy.porSabor, p.nombre, op.cantidad)
    e.hoy.porSabor.sort((a, b) => b.unidades - a.unidades)
    if (e.hoy.propias) sumarSabor(e.hoy.propias, p.nombre, op.cantidad)
    e.ultimas = [{ clientUid: op.clientUid, hora: horaBogota(op.creadaEn), sabor: p.nombre, total: 0, metodo: op.metodo, cargo, pendiente, cantidad: op.cantidad, compra: op.creadaEn },
      ...e.ultimas].slice(0, 40)
    return
  }

  // Un regalo no cobra nada, pero igual baja el stock y cuenta el costo
  const total = op.metodo === 'REGALO' ? 0 : op.total ?? p.precio * op.cantidad
  e.hoy.total += total
  e.hoy.costo += p.costo * op.cantidad
  e.hoy.unidades += op.cantidad
  if (op.metodo === 'EFECTIVO') e.hoy.efectivo += total
  else if (op.metodo === 'NEQUI') e.hoy.nequi += total // el fiado no es plata hasta que se cobra
  else if (op.metodo === 'MIXTO') {
    const efectivo = Math.min(op.efectivo ?? 0, total)
    e.hoy.efectivo += efectivo
    e.hoy.nequi += total - efectivo
  }

  if (p.tipo === 'CERVEZA') {
    const c = e.hoy.cerveza ?? { unidades: 0, total: 0, costo: 0, ganancia: 0 }
    c.unidades += op.cantidad
    c.total += total
    c.costo += p.costo * op.cantidad
    c.ganancia = c.total - c.costo
    e.hoy.cerveza = c
  }

  const fila = e.hoy.porSabor.find(s => s.sabor === p.nombre)
  if (fila) fila.unidades += op.cantidad
  else e.hoy.porSabor.push({ sabor: p.nombre, unidades: op.cantidad })
  e.hoy.porSabor.sort((a, b) => b.unidades - a.unidades)
  if (e.metaEquipo) e.metaEquipo.vendidas += op.cantidad
  // Lo que vende este celular es siempre de quien está logueado: cuenta en sus ventas propias
  if (e.hoy.propias) {
    const mia = e.hoy.propias.find(s => s.sabor === p.nombre)
    if (mia) mia.unidades += op.cantidad
    else e.hoy.propias.push({ sabor: p.nombre, unidades: op.cantidad })
  }

  e.ultimas = [{ clientUid: op.clientUid, hora: horaBogota(op.creadaEn), sabor: p.nombre, total, metodo: op.metodo, pendiente, cantidad: op.cantidad, medio: op.medio, mesa: op.mesa, compra: op.creadaEn,
    // Mientras sube se adivina con el precio de siempre; el servidor dice la última palabra
    enPromo: op.metodo !== 'REGALO' && total < p.precio * op.cantidad },
    ...e.ultimas].slice(0, 40)
}

export function nuevoUid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12)
}
