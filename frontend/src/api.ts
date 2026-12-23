import type { PublicKeyCredentialCreationOptionsJSON, PublicKeyCredentialRequestOptionsJSON } from '@simplewebauthn/browser'
import type {
  BaseVueltos, CategoriaGasto, CierreTurno, EntregaEquipo, ClienteConocido, CuentaEquipo, MetodoPagoEquipo, PagoEquipo, FrecuenciaPago, Terminos, FilaCargaEquipo, Liquidacion, Trabajador, DatosProducto, ListaFiados, PersonaFiado, Estado, EstadoPedido, LineaPedido, Metodo, MotivoMerma, Param, Pedido, PedidoCreado,
  LugarPlata, MovimientoPlata, Negocio, PedidoSugerido, Producto, RecomendacionCompra, Reporte, RespuestaVenta, SaldoPlata,
  TipoMovimiento, TipoAlerta, LugarSimple, ResumenCalle, PrestamoEquipo, NotaTrabajador, HistorialTrabajador, PremiosDia, DatosPremios, BonosEquipo, Proyeccion, CierreMes, VentaBorrada, ComprobanteItem,
  PorContar, ResultadoConteo, Idea, ResumenMesas,
} from './tipos'
import type { DatosPlan } from './suscripcion'

// Vacío = mismo dominio (en Railway el backend sirve el frontend). En desarrollo Vite hace proxy a :8080.
export const BASE = import.meta.env.VITE_API_URL ?? ''
const CLAVE_TOKEN = 'gz_token'

export class ApiError extends Error {
  status: number

  constructor(status: number, mensaje: string) {
    super(mensaje)
    this.status = status
  }
}

/** 4xx = el dato está mal y reintentar no lo arregla. 401/402/408/429 sí se pueden reintentar (402: suscripción vencida, lo pendiente espera a que renueve). */
export function esRechazo(e: unknown): boolean {
  return e instanceof ApiError && e.status >= 400 && e.status < 500 && ![401, 402, 408, 429].includes(e.status)
}

/** 402: el plan del negocio venció. Al trabajador es como le llega la noticia (su token no lleva el plan). */
export const esPlanVencido = (e: unknown): boolean => e instanceof ApiError && e.status === 402

/** El `negocio_id` del token (sin verificarlo: solo sirve para separar lo guardado en el celular; el servidor es quien manda). */
/** El contenido del token. `atob` da bytes sueltos: sin leerlos como UTF-8 un nombre con tildes o apóstrofo sale dañado. */
function leerClaims(token: string): Record<string, unknown> {
  const b64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0))))
}

export function negocioDelToken(token: string | null): number | null {
  if (!token) return null
  try {
    const n = leerClaims(token).negocio_id
    return typeof n === 'number' ? n : null
  } catch { return null }
}

/** Un claim del token (sin verificarlo: solo decide qué pantallas mostrar; los permisos los pone el servidor). */
function claimDelToken(token: string | null, claim: string): unknown {
  if (!token) return null
  try {
    return leerClaims(token)[claim] ?? null
  } catch { return null }
}

/** Lo que el celular guarda de un negocio y no debe verlo otro que entre después en el mismo celular. */
const LOCAL_POR_NEGOCIO = ['gz_estado', 'gz_confirmadas', 'gz_meta_celebrada', 'gz_plata_pedido']

export const sesion = {
  get token(): string | null {
    try { return localStorage.getItem(CLAVE_TOKEN) } catch { return null }
  },
  /** Un trabajador solo ve Vender y su día; el dueño lo ve todo. */
  get esTrabajador(): boolean {
    return claimDelToken(this.token, 'rol') === 'vendedor'
  },
  /** Quién es en este celular (para lo que se guarda por persona): el trabajador, o el dueño de ese negocio. */
  get quien(): string {
    const v = claimDelToken(this.token, 'vendedor_id')
    return this.negocioId + ':' + (typeof v === 'number' ? v : 'dueno')
  },
  get nombre(): string {
    const n = claimDelToken(this.token, 'nombre')
    return typeof n === 'string' ? n : ''
  },
  /** El nombre del negocio en Antigravity, si se entró con esa cuenta. Con PIN o Face ID el `nombre` es de otra cosa (un trabajador), así que no cuenta. */
  get nombreNegocio(): string {
    if (claimDelToken(this.token, 'iss') !== 'antigravity') return ''
    const n = claimDelToken(this.token, 'nombre')
    return typeof n === 'string' ? n.trim().slice(0, 40) : ''
  },
  /** El estado del plan que trae el token de Antigravity (prueba, pagado, vencido). Con PIN o Face ID no hay: no pasa por Antigravity. */
  get plan(): DatosPlan | null {
    if (claimDelToken(this.token, 'iss') !== 'antigravity') return null
    const texto = (c: string) => { const v = claimDelToken(this.token, c); return typeof v === 'string' ? v : null }
    return {
      estado: texto('estado'), vigenteHasta: texto('vigente_hasta'), renovar: texto('renovar'),
      recordarPago: claimDelToken(this.token, 'recordar_pago') === true,
      prueba: claimDelToken(this.token, 'prueba') === true,
    }
  },
  /** Negocio de la sesión actual. Los tokens sin el claim (los de antes) son el negocio 1. */
  get negocioId(): number {
    return negocioDelToken(this.token) ?? 1
  },
  guardar(token: string) {
    const antes = negocioDelToken(this.token)
    const ahora = negocioDelToken(token)
    try {
      // Entra otro negocio al mismo celular: se limpia lo que quedó del anterior (la cola pendiente se guarda aparte por negocio)
      if (antes !== null && ahora !== null && antes !== ahora) LOCAL_POR_NEGOCIO.forEach(k => localStorage.removeItem(k))
      localStorage.setItem(CLAVE_TOKEN, token)
    } catch { /* modo privado */ }
  },
  cerrar() {
    try { localStorage.removeItem(CLAVE_TOKEN) } catch { /* modo privado */ }
    window.dispatchEvent(new Event('gz:sesion'))
  },
}

async function pedir<T>(metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
  const headers: Record<string, string> = {}
  if (cuerpo !== undefined) headers['Content-Type'] = 'application/json'
  const token = sesion.token
  if (token) headers.Authorization = 'Bearer ' + token

  const control = new AbortController()
  const limite = setTimeout(() => control.abort(), 20000)
  let r: Response
  try {
    r = await fetch(BASE + ruta, {
      method: metodo, headers, signal: control.signal,
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    })
  } finally {
    clearTimeout(limite)
  }

  if (r.status === 401 && ruta !== '/api/auth/login' && ruta !== '/api/auth/invitacion' && !ruta.startsWith('/api/passkey/login')) sesion.cerrar()
  if (!r.ok) {
    let mensaje = 'Error ' + r.status
    try { mensaje = (await r.json()).error ?? mensaje } catch { /* sin cuerpo */ }
    throw new ApiError(r.status, mensaje)
  }
  if (r.status === 204) return undefined as T
  // Algunos endpoints responden 200 sin cuerpo cuando no hay nada (ej. el cierre de caja de hoy): eso es null, no un error
  const texto = await r.text()
  return (texto ? JSON.parse(texto) : null) as T
}

/** Mismo token, pero el cuerpo es binario (la foto de un comprobante). */
async function pedirBlob(ruta: string): Promise<Blob> {
  const headers: Record<string, string> = {}
  const token = sesion.token
  if (token) headers.Authorization = 'Bearer ' + token
  const r = await fetch(BASE + ruta, { headers })
  if (r.status === 401) sesion.cerrar()
  if (!r.ok) {
    let mensaje = 'Error ' + r.status
    try { mensaje = (await r.json()).error ?? mensaje } catch { /* sin cuerpo */ }
    throw new ApiError(r.status, mensaje)
  }
  return r.blob()
}

/**
 * Entrega un archivo: en el iPhone abre la hoja de compartir (AirDrop, WhatsApp, Archivos); si no se puede, lo descarga.
 */
async function compartirOBajar(blob: Blob, nombre: string): Promise<void> {
  const archivo = new File([blob], nombre, { type: blob.type })
  if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [archivo] })) {
    try {
      await navigator.share({ files: [archivo], title: nombre })
      return
    } catch (e) {
      // El usuario cerró la hoja o el navegador no lo dejó: seguimos con la descarga
      if (e instanceof DOMException && e.name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

/** Mismo token, pero el cuerpo es texto (el CSV de los reportes). */
async function pedirTexto(ruta: string): Promise<string> {
  const headers: Record<string, string> = {}
  const token = sesion.token
  if (token) headers.Authorization = 'Bearer ' + token

  const r = await fetch(BASE + ruta, { headers })
  if (r.status === 401) sesion.cerrar()
  if (!r.ok) throw new ApiError(r.status, 'Error ' + r.status)
  return r.text()
}

/** Sube texto plano (un CSV) y espera JSON de vuelta (el resultado de importar). */
async function pedirEnviandoTexto<T>(ruta: string, texto: string): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'text/plain;charset=utf-8' }
  const token = sesion.token
  if (token) headers.Authorization = 'Bearer ' + token

  const r = await fetch(BASE + ruta, { method: 'POST', headers, body: texto })
  if (r.status === 401) sesion.cerrar()
  if (!r.ok) {
    let mensaje = 'Error ' + r.status
    try { mensaje = (await r.json()).error ?? mensaje } catch { /* sin cuerpo */ }
    throw new ApiError(r.status, mensaje)
  }
  return r.json() as Promise<T>
}

// Opciones de WebAuthn tal como las arma el servidor (van directo a @simplewebauthn/browser)
type OpcionesFaceId<T> = { solicitud: string; opciones: { publicKey: T } }
type RespuestaFaceId = { solicitud: string; credencial: string; nombre?: string }
export interface Arranque { disponible: boolean; ventas: number; hasta: string | null }
export interface PasskeyInfo { id: number; nombre: string; creadaEn: string; usadaEn: string | null }

type VentaApi ={ clientUid: string; productoId: number; metodo: Metodo; cantidad: number; creadaEn: string; total?: number; cliente?: string; telefono?: string; efectivo?: number; salidaUid?: string; medio?: string; mesa?: string }
type EntradaApi = { clientUid: string; productoId: number; cantidad: number }
/** Un movimiento de inventario: `cantidad` para ENTRADA/MERMA, `real` para CONTEO. */
type MovimientoApi = {
  clientUid: string
  productoId: number
  tipo: TipoMovimiento
  cantidad?: number
  real?: number
  motivo?: MotivoMerma
}
type RespuestaMovimiento = { clientUid: string; estado: string; error: string | null }
type GastoApi = { clientUid: string; categoria: CategoriaGasto; concepto: string; monto: number; creadoEn: string; lugar?: LugarPlata }

/** «Ya le pagué»: `montoEfectivo` solo con MIXTO; `quedaDebiendo` deja pendiente lo que falte. */
export type DatosPagoEquipo = { metodo: MetodoPagoEquipo; monto: number; montoEfectivo?: number; quedaDebiendo: boolean; lugarEfectivo?: LugarPlata }
type ArqueoApi = { clientUid: string; contado: number; nota: string | null; creadoEn: string; casa?: number; nequi?: number }

/** Cómo se puede entrar a esta caja (público). `antigravity` vacío = solo PIN y Face ID. */
export type Acceso = { antigravity: string; pinDueno: boolean; negocioFaceId: number }

export const api = {
  acceso: () => pedir<Acceso>('GET', '/api/acceso'),
  /** `negocio` es el código del negocio de un trabajador; sin él se entra al negocio principal. */
  login: (pin: string, negocio?: number) => pedir<{ token: string }>('POST', '/api/auth/login', negocio ? { pin, negocio } : { pin }),
  /** El enlace personal de un trabajador (solo el dueño): con tocarlo, entra a su negocio. */
  invitarTrabajador: (id: number) => pedir<{ codigo: string; vigenteHasta: string }>('POST', `/api/equipo/${id}/invitacion`),
  canjearInvitacion: (codigo: string) => pedir<{ token: string }>('POST', '/api/auth/invitacion', { codigo }),
  codigoNegocio: () => pedir<{ codigo: number }>('GET', '/api/seguridad/codigo'),
  cerrarSesiones: (equipo: boolean) => pedir<{ ok: boolean }>('POST', '/api/seguridad/cerrar-sesiones', { equipo }),
  estado: () => pedir<Estado>('GET', '/api/estado'),
  equipo: () => pedir<Trabajador[]>('GET', '/api/equipo'),
  crearTrabajador: (d: { nombre: string; pin: string; comisionPct: number }) => pedir<Trabajador>('POST', '/api/equipo', d),
  cambiarTrabajador: (id: number, d: { nombre?: string; pin?: string; comisionPct?: number; activo?: boolean }) =>
    pedir<Trabajador>('PATCH', '/api/equipo/' + id, d),
  cargarTrabajador: (id: number, items: { productoId: number; llevo: number }[]) =>
    pedir<FilaCargaEquipo[]>('PUT', '/api/equipo/' + id + '/carga', { items }),
  /** Suma granizados a lo que el trabajador ya sacó hoy (cargarTrabajador lo reemplaza). */
  agregarCargaTrabajador: (id: number, items: { productoId: number; llevo: number }[]) =>
    pedir<FilaCargaEquipo[]>('POST', '/api/equipo/' + id + '/carga/agregar', { items }),
  baseTrabajador: (id: number) => pedir<BaseVueltos>('GET', '/api/equipo/' + id + '/base'),
  pasarBase: (id: number, monto: number) => pedir<BaseVueltos>('POST', '/api/equipo/' + id + '/base', { monto }),
  quitarBase: (baseId: number) => pedir<BaseVueltos>('DELETE', '/api/equipo/base/' + baseId),
  misEntregas: () => pedir<EntregaEquipo[]>('GET', '/api/mi-turno/entregas'),
  entregarAlDueno: (efectivo: number, nequi: number, transferencia: number) =>
    pedir<EntregaEquipo>('POST', '/api/mi-turno/entregas', { efectivo, nequi, transferencia }),
  entregasTrabajador: (id: number) => pedir<EntregaEquipo[]>('GET', '/api/equipo/' + id + '/entregas'),
  responderEntrega: (entregaId: number, recibida: boolean) =>
    pedir<EntregaEquipo>('POST', '/api/equipo/entregas/' + entregaId + '/responder', { recibida }),
  miBase: () => pedir<BaseVueltos>('GET', '/api/mi-turno/base'),
  pasajesAMano: (id: number) => pedir<CuentaEquipo>('POST', '/api/equipo/' + id + '/pasajes/a-mano'),
  cuentaTrabajador: (id: number) => pedir<CuentaEquipo>('GET', '/api/equipo/' + id + '/cuenta'),
  pagarTrabajador: (id: number, pago: DatosPagoEquipo) =>
    pedir<PagoEquipo>('POST', '/api/equipo/' + id + '/pagos', pago),
  anularPagoTrabajador: (pagoId: number) => pedir<PagoEquipo>('POST', '/api/equipo/pagos/' + pagoId + '/anular'),
  prestar: (id: number, d: { monto: number; lugar: LugarPlata; nota?: string }) =>
    pedir<PrestamoEquipo>('POST', '/api/equipo/' + id + '/prestamos', d),
  quitarPrestamo: (prestamoId: number) => pedir<void>('DELETE', '/api/equipo/prestamos/' + prestamoId),
  anotarFaltante: (id: number, productoId: number, cantidad: number) =>
    pedir<FilaCargaEquipo>('POST', '/api/equipo/' + id + '/faltantes', { productoId, cantidad }),
  porContar: (id: number, dia: string) => pedir<PorContar>('GET', '/api/equipo/' + id + '/conteo?dia=' + dia),
  contarDevolucion: (id: number, dia: string, items: { productoId: number; devolvio: number }[]) =>
    pedir<ResultadoConteo>('POST', '/api/equipo/' + id + '/conteo', { dia, items }),
  historialEquipo: (desde: string, hasta: string) =>
    pedir<HistorialTrabajador[]>('GET', '/api/equipo/historial?desde=' + desde + '&hasta=' + hasta),
  misPrestamos: () => pedir<PrestamoEquipo[]>('GET', '/api/mi-turno/prestamos'),
  misNotas: () => pedir<NotaTrabajador[]>('GET', '/api/mi-turno/notas'),
  leerNota: (id: number) => pedir<NotaTrabajador>('POST', '/api/mi-turno/notas/' + id + '/leida'),
  notasDe: (vendedorId: number) => pedir<NotaTrabajador[]>('GET', '/api/equipo/' + vendedorId + '/notas'),
  escribirNota: (vendedorId: number, texto: string) => pedir<NotaTrabajador>('POST', '/api/equipo/' + vendedorId + '/notas', { texto }),
  notaATodos: (texto: string) => pedir<{ enviadas: number }>('POST', '/api/equipo/notas', { texto }),
  borrarNota: (id: number) => pedir<void>('DELETE', '/api/equipo/notas/' + id),
  ponerMeta: (meta: number) => pedir<PremiosDia>('POST', '/api/mi-turno/meta', { meta }),
  datosPremios: () => pedir<DatosPremios>('GET', '/api/equipo/premios/datos'),
  bonosEquipo: () => pedir<BonosEquipo>('GET', '/api/equipo/bonos'),
  miProyeccion: () => pedir<Proyeccion>('GET', '/api/mi-turno/proyeccion'),
  proyeccionesEquipo: () => pedir<Proyeccion[]>('GET', '/api/equipo/proyeccion'),
  /** El logo del negocio, como data URL (null si no tiene). */
  verLogo: () => pedir<{ imagen: string | null }>('GET', '/api/logo'),
  guardarLogo: (imagen: string) => pedir<void>('PUT', '/api/logo', { imagen }),
  quitarLogo: () => pedir<void>('DELETE', '/api/logo'),

  /** La foto de un producto, como data URL. */
  verFoto: (id: number) => pedir<{ imagen: string | null }>('GET', `/api/productos/${id}/foto`),
  guardarFoto: (id: number, imagen: string) => pedir<void>('PUT', `/api/productos/${id}/foto`, { imagen }),
  quitarFoto: (id: number) => pedir<void>('DELETE', `/api/productos/${id}/foto`),
  /** Las ideas que este negocio le ha mandado a Antigravity, y mandar una nueva. */
  ideas: () => pedir<Idea[]>('GET', '/api/sugerencias'),
  mandarIdea: (texto: string) => pedir<Idea>('POST', '/api/sugerencias', { texto }),

  /** «Arrancar en limpio»: si este negocio puede borrar sus pruebas, y borrarlas. */
  arranque: () => pedir<Arranque>('GET', '/api/arranque'),
  arrancarEnLimpio: (confirmacion: string) => pedir<Arranque>('POST', '/api/arranque', { confirmacion }),
  /** La foto del comprobante de una venta, como data URL ya comprimido. */
  subirComprobante: (ventaUid: string, imagen: string) => pedir<void>('POST', '/api/comprobantes', { ventaUid, imagen }),
  /** La foto como Blob (se pide con el token, así que no sirve un <img src> directo). */
  verComprobante: (ventaUid: string) => pedirBlob('/api/comprobantes/' + encodeURIComponent(ventaUid)),
  /** El trabajador: sus pagos recientes y su respuesta a "¿te pagaron?". */
  misPagos: () => pedir<PagoEquipo[]>('GET', '/api/mi-turno/pagos'),
  responderPago: (id: number, recibido: boolean, firma?: string) =>
    pedir<PagoEquipo>('POST', '/api/mi-turno/pagos/' + id + '/responder', { recibido, firma }),
  liquidacionEquipo: (desde: string, hasta: string) =>
    pedir<Liquidacion[]>('GET', '/api/equipo/liquidacion?desde=' + desde + '&hasta=' + hasta),
  /** El trabajador cierra su día: devuelve lo que entrega y lo que devuelve, y el dueño recibe el resumen. */
  cerrarTurno: () => pedir<CierreTurno>('POST', '/api/mi-turno/cierre'),
  /** Los términos del trabajo con las tarifas de hoy. */
  terminos: () => pedir<Terminos>('GET', '/api/mi-turno/terminos'),
  elegirPago: (frecuencia: FrecuenciaPago) => pedir<Terminos>('POST', '/api/mi-turno/pago', { frecuencia }),
  aceptarTerminos: (version: string) => pedir<Terminos>('POST', '/api/mi-turno/terminos/aceptar', { version }),
  /** Plan de la calle: los lugares guardados, empezar y terminar una salida, la alerta y (solo el dueño) el mapa. */
  calleLugares: () => pedir<LugarSimple[]>('GET', '/api/calle/lugares'),
  salidaIniciar: (d: { clientUid: string; lugar: string; lat?: number; lng?: number; inicio: string; prueba?: boolean }) =>
    pedir<{ clientUid: string; lugarId: number; lugar: string }>('POST', '/api/calle/salidas', d),
  salidaTerminar: (salidaUid: string, d: { fin: string; pasaje: number; incidentes?: string; nota?: string }) =>
    pedir<{ unidades: number; total: number; horas: number; comision: number; pasajeADevolver: number; veredicto: string }>(
      'POST', '/api/calle/salidas/' + encodeURIComponent(salidaUid) + '/terminar', d),
  sos: (d: { clientUid: string; tipo: TipoAlerta; lat?: number; lng?: number }) => pedir<{ id: number }>('POST', '/api/calle/sos', d),
  calleResumen: () => pedir<ResumenCalle>('GET', '/api/calle/resumen'),
  venta: (v: VentaApi) => pedir<RespuestaVenta>('POST', '/api/ventas', v),
  lote: (ventas: VentaApi[]) => pedir<RespuestaVenta[]>('POST', '/api/ventas/lote', { ventas }),
  deshacer: (clientUid: string) => pedir<void>('DELETE', '/api/ventas/' + encodeURIComponent(clientUid)),
  entrada: (e: EntradaApi) => pedir<{ estado: string }>('POST', '/api/inventario/entradas', e),
  movimiento: (m: MovimientoApi) => pedir<RespuestaMovimiento>('POST', '/api/inventario/movimientos', m),
  gasto: (g: GastoApi) => pedir<{ clientUid: string; estado: string; error: string | null }>('POST', '/api/gastos', g),
  /** `dia` = "2026-11-05": pasa el gasto al día en que de verdad se hizo. */
  cambiarFechaGasto: (clientUid: string, dia: string) =>
    pedir<void>('POST', '/api/gastos/' + encodeURIComponent(clientUid) + '/fecha', { dia }),
  borrarGasto: (clientUid: string) => pedir<void>('DELETE', '/api/gastos/' + encodeURIComponent(clientUid)),
  arqueo: (a: ArqueoApi) => pedir<{ clientUid: string; estado: string; error: string | null }>('POST', '/api/arqueo', a),
  cierreHoy: () => pedir<ArqueoHoy | null>('GET', '/api/arqueo'),
  negocio: () => pedir<Negocio>('GET', '/api/negocio'),
  fiados: () => pedir<ListaFiados>('GET', '/api/fiados'),
  /** Los que ya han fiado, con su celular: para no pedirlo otra vez. */
  fiadosConocidos: () => pedir<ClienteConocido[]>('GET', '/api/fiados/conocidos'),
  cobrarFiado: (ids: number[], lugar: 'CAJA' | 'NEQUI', clientUid: string) =>
    pedir<PersonaFiado>('POST', '/api/fiados/cobrar', { ids, lugar, clientUid }),
  telefonoFiado: (id: number, telefono: string) => pedir<PersonaFiado>('PUT', '/api/fiados/' + id + '/telefono', { telefono }),
  /** Manda el recordatorio por el bot de WhatsApp (una vez al día por persona). */
  recordarFiado: (ids: number[]) => pedir<PersonaFiado>('POST', '/api/fiados/recordar', { ids }),
  plata: () => pedir<SaldoPlata>('GET', '/api/plata'),
  contarPlata: (c: { clientUid: string; caja: number; casa: number; nequi: number }) =>
    pedir<{ estado: string }>('POST', '/api/plata/conteo', c),
  ingreso: (i: { clientUid: string; concepto: string; monto: number; lugar: LugarPlata; cuentaGanancia: boolean }) =>
    pedir<{ estado: string }>('POST', '/api/ingresos', i),
  trasladar: (t: { clientUid: string; monto: number; desde: LugarPlata; hacia: LugarPlata }) =>
    pedir<{ estado: string }>('POST', '/api/plata/traslado', t),
  crearMeta: (m: { clientUid: string; nombre: string; objetivo: number; lugar?: LugarPlata; paraPedido?: boolean }) =>
    pedir<{ estado: string }>('POST', '/api/plata/metas', m),
  aportarMeta: (metaId: number, a: { clientUid: string; monto: number }) =>
    pedir<{ estado: string }>('POST', '/api/plata/metas/' + metaId + '/aporte', a),
  borrarMeta: (metaId: number) => pedir<void>('DELETE', '/api/plata/metas/' + metaId),
  /** «Me pagué»: lo que el dueño saca del negocio para él. */
  retirar: (r: { clientUid: string; monto: number; lugar: LugarPlata; nota: string }) =>
    pedir<{ estado: string }>('POST', '/api/plata/retiros', r),
  borrarRetiro: (clientUid: string) => pedir<void>('DELETE', '/api/plata/retiros/' + encodeURIComponent(clientUid)),
  /** El cierre de un mes (2026-11); sin mes, el que va en curso. */
  cierreMes: (mes?: string) => pedir<CierreMes>('GET', '/api/reportes/mes' + (mes ? '?mes=' + mes : '')),
  mesas: (desde: string, hasta: string) => pedir<ResumenMesas>('GET', `/api/mesas?desde=${desde}&hasta=${hasta}`),
  ventasBorradas: (desde: string, hasta: string) => pedir<VentaBorrada[]>('GET', `/api/ventas/borradas?desde=${desde}&hasta=${hasta}`),
  /** Las fotos de comprobantes de los últimos 30 días, con la venta de cada una (solo el dueño). */
  comprobantes: () => pedir<ComprobanteItem[]>('GET', '/api/comprobantes'),
  /** La copia de todo (.zip con un Excel por tabla). En el iPhone la comparte; si no se puede, la descarga. */
  descargarRespaldo: async () => {
    const blob = await pedirBlob('/api/reportes/respaldo.zip')
    await compartirOBajar(blob, 'copia-' + new Date().toISOString().slice(0, 10) + '.zip')
  },
  movimientosPlata: (dias = 14) => pedir<MovimientoPlata[]>('GET', '/api/plata/movimientos?dias=' + dias),
  recomendacion: () => pedir<RecomendacionCompra>('GET', '/api/pedido/recomendacion'),
  borrarIngreso: (clientUid: string) => pedir<void>('DELETE', '/api/ingresos/' + encodeURIComponent(clientUid)),
  pedido: (presupuesto?: number, dias?: number) => {
    const q = new URLSearchParams()
    if (presupuesto !== undefined) q.set('presupuesto', String(presupuesto))
    if (dias !== undefined) q.set('dias', String(dias))
    return pedir<PedidoSugerido>('GET', '/api/pedido/sugerido' + (q.size ? '?' + q : ''))
  },
  crearPedido: (items: LineaPedido[]) => pedir<PedidoCreado>('POST', '/api/pedidos', { items }),
  pedidos: (estado?: EstadoPedido) => pedir<Pedido[]>('GET', '/api/pedidos' + (estado ? '?estado=' + estado : '')),
  recibirPedido: (pedidoId: number, clientUid: string, items: LineaPedido[], pagoLugar?: LugarPlata, bono?: number) =>
    pedir<{ estado: string }>('POST', '/api/pedidos/' + pedidoId + '/recibido', { clientUid, items, pagoLugar, bono }),
  cancelarPedido: (pedidoId: number) => pedir<{ estado: string }>('POST', '/api/pedidos/' + pedidoId + '/cancelar'),
  /** Cambiar el bono/descuento del proveedor en un pedido que ya llegó. */
  ajustarBonoPedido: (pedidoId: number, bono: number) =>
    pedir<Pedido>('POST', '/api/pedidos/' + pedidoId + '/bono', { bono }),
  productos: () => pedir<Producto[]>('GET', '/api/productos'),
  reportes: (desde: string, hasta: string) => pedir<Reporte>('GET', `/api/reportes?desde=${desde}&hasta=${hasta}`),
  /** El CSV del periodo. En el iPhone lo comparte (AirDrop, WhatsApp, Archivos); si no se puede, lo descarga. */
  descargarReporte: async (desde: string, hasta: string) => {
    const texto = await pedirTexto(`/api/reportes/ventas.csv?desde=${desde}&hasta=${hasta}`)
    await compartirOBajar(new Blob([texto], { type: 'text/csv;charset=utf-8' }), `ventas-${desde}_${hasta}.csv`)
  },
  /** Las cuentas semana por semana (ventas, costos, equipo, gastos, pedidos y lo que te pagaste). */
  descargarCuentas: async (desde: string, hasta: string) => {
    const texto = await pedirTexto(`/api/reportes/cuentas.csv?desde=${desde}&hasta=${hasta}`)
    await compartirOBajar(new Blob([texto], { type: 'text/csv;charset=utf-8' }), `cuentas-${desde}_${hasta}.csv`)
  },
  crearProducto: (d: DatosProducto) => pedir<Producto>('POST', '/api/productos', d),
  editarProducto: (id: number, d: DatosProducto) => pedir<Producto>('PUT', '/api/productos/' + id, d),
  /** Borra el sabor; si ya tiene ventas o pedidos solo lo oculta (borrado=false). */
  eliminarProducto: (id: number) => pedir<{ borrado: boolean }>('DELETE', '/api/productos/' + id),
  config: () => pedir<Param[]>('GET', '/api/config'),
  guardarConfig: (clave: string, valor: string) => pedir<Param>('PUT', '/api/config/' + clave, { valor }),
  passkeyEntradaOpciones: () => pedir<OpcionesFaceId<PublicKeyCredentialRequestOptionsJSON>>('POST', '/api/passkey/login/opciones'),
  passkeyEntrar: (r: RespuestaFaceId) => pedir<{ token: string }>('POST', '/api/passkey/login', r),
  passkeyRegistroOpciones: () => pedir<OpcionesFaceId<PublicKeyCredentialCreationOptionsJSON>>('POST', '/api/passkey/registro/opciones'),
  passkeyRegistrar: (r: RespuestaFaceId) => pedir<PasskeyInfo>('POST', '/api/passkey/registro', r),
  passkeys: () => pedir<PasskeyInfo[]>('GET', '/api/passkey'),
  borrarPasskey: (id: number) => pedir<void>('DELETE', '/api/passkey/' + id),
  /** Ventas históricas de otro sistema. CSV: fecha;sabor;cantidad;precioUnitario[;metodo]. No toca el stock. */
  importarVentas: (csv: string) => pedirEnviandoTexto<ImportarResultado>('/api/ventas/importar', csv),
}

export interface ImportarResultado {
  importadas: number
  repetidas: number
  errores: { fila: number; motivo: string }[]
}

export type ApiSync = Pick<typeof api, 'lote' | 'venta' | 'entrada' | 'movimiento' | 'gasto' | 'arqueo' | 'recibirPedido' | 'salidaIniciar' | 'salidaTerminar'>

/** El cierre de hoy (`GET /api/arqueo`): nulo si todavía no cerraste. */
export interface ArqueoHoy { esperado: number; contado: number; diferencia: number; nota: string | null }
