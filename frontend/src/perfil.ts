import { limpiarCompra, type Compra } from './compra'
import { limpiarMedios } from './medios'
import { limpiarMesas } from './mesas'
import { limpiarRecibo, type DatosRecibo } from './recibo'
import { fondoValido, marcaValida } from './paleta'
import { createContext, useContext } from 'react'
import type { Tipo } from './tipos'

/** Perfil del negocio: lo llena la bienvenida y lo guarda el servidor (ajuste `PERFIL`, JSON corto). */
export type Rubro = 'granizados' | 'cafe' | 'comida' | 'belleza' | 'artesanias' | 'tienda' | 'otro'

/** Colores que puede escoger un negocio. `muestra` es el círculo del selector; el resto del tono vive en estilos.css. */
export const COLORES = [
  { id: 'rojo', nombre: 'Rojo', muestra: '#e53935' },
  { id: 'naranja', nombre: 'Naranja', muestra: '#d84315' },
  { id: 'verde', nombre: 'Verde', muestra: '#2e7d32' },
  { id: 'azul', nombre: 'Azul', muestra: '#1565c0' },
  { id: 'morado', nombre: 'Morado', muestra: '#6a3ab2' },
  { id: 'rosado', nombre: 'Rosado', muestra: '#c2185b' },
  { id: 'lila', nombre: 'Lila', muestra: '#8e24aa' },
  { id: 'vino', nombre: 'Vino', muestra: '#880e4f' },
  { id: 'turquesa', nombre: 'Turquesa', muestra: '#00796b' },
  { id: 'cafe', nombre: 'Café', muestra: '#6d4c41' },
  { id: 'dorado', nombre: 'Dorado', muestra: '#8d6708' },
  { id: 'grafito', nombre: 'Grafito', muestra: '#455a64' },
] as const
export type ColorId = (typeof COLORES)[number]['id']

export interface Perfil {
  nombre: string
  rubro: Rubro
  /** Color de la app para este negocio. Sin valor = rojo, el de siempre. */
  color?: ColorId
  /** Color principal propio (#rrggbb): manda sobre `color`. Ver `paleta.ts`. */
  marca?: string
  /** Fondo suave propio (#rrggbb) para el modo claro. */
  fondo?: string
  /** Otros medios de pago además de Nequi y efectivo (Daviplata, tarjeta…). Ver `medios.ts`. */
  medios?: string[]
  /** Si atiende en mesas: sus nombres («Mesa 1», «Terraza»…). Sin valor no usa mesas. Ver `mesas.ts`. */
  mesas?: string[]
  /** Cómo le compra al proveedor y si arma pedidos. Ver `compra.ts`. */
  compra?: Compra
  /** Datos que salen en el recibo impreso. Ver `recibo.ts`. */
  recibo?: DatosRecibo
  /** Número que cambia cada vez que se pone un logo nuevo; sin valor no hay logo (la imagen se pide aparte). */
  logo?: number
  /** Se usan en pantalla: si no trabaja con equipo no ve Equipo; si no fía no ve Fiados. */
  equipo: boolean
  fiados: boolean
  /** Solo se guarda cuando es false: vende en un local fijo y no sale a la calle, así Ajustes no le muestra el plan de la calle. */
  calle?: boolean
  /** Solo se guarda cuando es false: el equipo es de cajeros (reciben la plata en el local, sin comisión). El servidor también lo lee. */
  comision?: boolean
  /** Nombres propios de los 4 tipos («Sencillo», «Doble»…). Lo que falta usa el del rubro. */
  etiquetas?: Partial<Record<Tipo, string>>
  /** A quién le compra el negocio. Sin nombre se dice «tu proveedor»: la caja no habla de ningún proveedor en particular. */
  proveedor?: string
}

export const MAX_PROVEEDOR = 40

/** Cómo se le dice al proveedor en pantalla. */
export function nombreProveedor(p: Perfil): string {
  return p.proveedor?.trim() || 'tu proveedor'
}

/** `alMomento`: se prepara cuando lo piden, así que no se cuenta en inventario. */
interface PlantillaProducto { sabor: string; tipo: Tipo; precio: number; categoria?: string; alMomento?: boolean }
interface InfoRubro {
  titulo: string
  detalle: string
  /** Cómo se llama una unidad vendida, en singular. */
  unidad: string
  /** Cómo se llama cada cosa de la carta: «sabor» en granizados, «producto» en lo demás. */
  item: string
  etiquetas: Record<Tipo, string>
  /** Los tipos (tamaños) que tiene sentido mostrar. Sin valor = los cuatro. Con solo NORMAL no se pregunta el tipo: se usan categorías. */
  tipos?: Tipo[]
  /** Ejemplo del nombre de un producto, para el formulario. */
  ejemplo: string
  /** Vende servicios: lo que se agrega no se cuenta en inventario y no hay nada que cargarle al equipo. */
  servicios?: boolean
  plantilla: PlantillaProducto[]
}

export const TIPOS: Tipo[] = ['NORMAL', 'CREMOSO', 'GRANDE', 'CERVEZA']
/** Un nombre de tipo largo no cabe en los chips. */
export const MAX_ETIQUETA = 14

export const RUBROS: Record<Rubro, InfoRubro> = {
  granizados: {
    titulo: 'Granizados y bebidas', detalle: 'Sachets, cócteles, jugos', unidad: 'granizado', item: 'sabor', ejemplo: 'Piña colada',
    etiquetas: { NORMAL: 'Normal', CREMOSO: 'Cremoso', GRANDE: 'Grande', CERVEZA: 'Cerveza' },
    plantilla: [
      { sabor: 'Margarita', tipo: 'NORMAL', precio: 6000 }, { sabor: 'Mojito', tipo: 'NORMAL', precio: 6000 },
      { sabor: 'Piña colada', tipo: 'CREMOSO', precio: 7000 }, { sabor: 'Margarita', tipo: 'GRANDE', precio: 10000 },
    ],
  },
  cafe: {
    titulo: 'Café y panadería', detalle: 'Tinto, pan, postres', unidad: 'producto', item: 'producto', ejemplo: 'Capuchino',
    etiquetas: { NORMAL: 'Sencillo', CREMOSO: 'Especial', GRANDE: 'Grande', CERVEZA: 'Cerveza' },
    plantilla: [
      { sabor: 'Tinto', tipo: 'NORMAL', precio: 2000, categoria: 'Bebidas', alMomento: true },
      { sabor: 'Café con leche', tipo: 'NORMAL', precio: 4000, categoria: 'Bebidas', alMomento: true },
      { sabor: 'Capuchino', tipo: 'NORMAL', precio: 6000, categoria: 'Bebidas', alMomento: true },
      { sabor: 'Pan de bono', tipo: 'NORMAL', precio: 3000, categoria: 'Panadería' },
    ],
  },
  comida: {
    titulo: 'Comida rápida', detalle: 'Empanadas, perros, papas', unidad: 'producto', item: 'producto', ejemplo: 'Empanada',
    etiquetas: { NORMAL: 'Sencillo', CREMOSO: 'Combo', GRANDE: 'Grande', CERVEZA: 'Cerveza' },
    plantilla: [
      { sabor: 'Empanada', tipo: 'NORMAL', precio: 3000, categoria: 'Fritos' },
      { sabor: 'Papas', tipo: 'NORMAL', precio: 5000, categoria: 'Fritos', alMomento: true },
      { sabor: 'Perro caliente', tipo: 'CREMOSO', precio: 8000, categoria: 'Platos', alMomento: true },
      { sabor: 'Hamburguesa', tipo: 'GRANDE', precio: 15000, categoria: 'Platos', alMomento: true },
    ],
  },
  belleza: {
    titulo: 'Uñas y belleza', detalle: 'Manicure, peluquería, barbería', unidad: 'servicio', item: 'servicio', ejemplo: 'Semipermanente', tipos: ['NORMAL'], servicios: true,
    etiquetas: { NORMAL: 'Normal', CREMOSO: 'Especial', GRANDE: 'Grande', CERVEZA: 'Cerveza' },
    plantilla: [
      { sabor: 'Manicure tradicional', tipo: 'NORMAL', precio: 20000, categoria: 'Manos', alMomento: true },
      { sabor: 'Semipermanente', tipo: 'NORMAL', precio: 45000, categoria: 'Manos', alMomento: true },
      { sabor: 'Uñas acrílicas', tipo: 'NORMAL', precio: 90000, categoria: 'Manos', alMomento: true },
      { sabor: 'Pedicure', tipo: 'NORMAL', precio: 30000, categoria: 'Pies', alMomento: true },
      { sabor: 'Retiro de esmalte', tipo: 'NORMAL', precio: 10000, categoria: 'Otros servicios', alMomento: true },
    ],
  },
  artesanias: {
    titulo: 'Tejidos y artesanías', detalle: 'Crochet, bisutería, hecho a mano', unidad: 'producto', item: 'producto', ejemplo: 'Bolso tejido', tipos: ['NORMAL'],
    etiquetas: { NORMAL: 'Normal', CREMOSO: 'Especial', GRANDE: 'Grande', CERVEZA: 'Cerveza' },
    plantilla: [
      { sabor: 'Muñeco amigurumi', tipo: 'NORMAL', precio: 35000, categoria: 'Muñecos' },
      { sabor: 'Bolso tejido', tipo: 'NORMAL', precio: 60000, categoria: 'Accesorios' },
      { sabor: 'Gorro', tipo: 'NORMAL', precio: 30000, categoria: 'Ropa' },
      { sabor: 'Llavero', tipo: 'NORMAL', precio: 10000, categoria: 'Accesorios' },
    ],
  },
  tienda: {
    titulo: 'Tienda y ropa', detalle: 'Ropa, accesorios, variedades', unidad: 'producto', item: 'producto', ejemplo: 'Camiseta', tipos: ['NORMAL'],
    etiquetas: { NORMAL: 'Normal', CREMOSO: 'Especial', GRANDE: 'Grande', CERVEZA: 'Cerveza' },
    plantilla: [
      { sabor: 'Camiseta', tipo: 'NORMAL', precio: 35000, categoria: 'Ropa' },
      { sabor: 'Gorra', tipo: 'NORMAL', precio: 25000, categoria: 'Accesorios' },
      { sabor: 'Aretes', tipo: 'NORMAL', precio: 10000, categoria: 'Accesorios' },
    ],
  },
  otro: {
    titulo: 'Otro negocio', detalle: 'Tú agregas tus productos', unidad: 'producto', item: 'producto', ejemplo: 'El nombre de lo que vendes', tipos: ['NORMAL'],
    etiquetas: { NORMAL: 'Normal', CREMOSO: 'Especial', GRANDE: 'Grande', CERVEZA: 'Cerveza' },
    plantilla: [],
  },
}

/** Un negocio de antes del perfil se ve y se comporta como siempre: Dopamina Cocktails, con todo prendido. */
export const PERFIL_ANTIGUO: Perfil = { nombre: '', rubro: 'granizados', equipo: true, fiados: true }

export function leerPerfil(texto: string | null | undefined): Perfil {
  if (!texto) return PERFIL_ANTIGUO
  try {
    const j = JSON.parse(texto) as Partial<Perfil>
    const etiquetas = limpiarEtiquetas(j.etiquetas)
    return {
      nombre: typeof j.nombre === 'string' ? repararTexto(j.nombre).slice(0, 40) : '',
      rubro: j.rubro && j.rubro in RUBROS ? j.rubro : 'granizados',
      equipo: j.equipo !== false,
      fiados: j.fiados !== false,
      color: COLORES.find(c => c.id === j.color && c.id !== 'rojo')?.id,
      ...(marcaValida(j.marca) ? { marca: marcaValida(j.marca) } : {}),
      ...(fondoValido(j.fondo) ? { fondo: fondoValido(j.fondo) } : {}),
      ...(limpiarMedios(j.medios).length ? { medios: limpiarMedios(j.medios) } : {}),
      ...(limpiarMesas(j.mesas).length ? { mesas: limpiarMesas(j.mesas) } : {}),
      ...(limpiarCompra(j.compra) ? { compra: limpiarCompra(j.compra) } : {}),
      ...(limpiarRecibo(j.recibo) ? { recibo: limpiarRecibo(j.recibo) } : {}),
      ...(typeof j.logo === 'number' && j.logo > 0 ? { logo: j.logo } : {}),
      ...(j.calle === false ? { calle: false } : {}),
      ...(j.comision === false ? { comision: false } : {}),
      ...(etiquetas ? { etiquetas } : {}),
      ...(typeof j.proveedor === 'string' && j.proveedor.trim() ? { proveedor: j.proveedor.trim().slice(0, MAX_PROVEEDOR) } : {}),
    }
  } catch {
    return PERFIL_ANTIGUO
  }
}

/** Con la cuenta de Antigravity el nombre del negocio es el de allá: así se llama igual en el panel y en la caja. */
export function conNombreDeCuenta(p: Perfil, nombreCuenta: string): Perfil {
  return nombreCuenta ? { ...p, nombre: nombreCuenta } : p
}

/**
 * Arregla un nombre que quedó guardado con las tildes dañadas («Anaâ…s» en vez de «Ana’s»). Solo cambia el texto si,
 * leído byte por byte, es UTF-8 válido: «Peña» o «José» no lo son y quedan como están.
 */
export function repararTexto(texto: string): string {
  const codigos = Array.from(texto, c => c.charCodeAt(0))
  if (codigos.some(c => c > 255)) return texto
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(codigos))
  } catch {
    return texto
  }
}

/** Solo los 4 tipos conocidos, con texto y de un largo que cabe. Sin ninguno, undefined. */
function limpiarEtiquetas(e: unknown): Perfil['etiquetas'] {
  if (!e || typeof e !== 'object') return undefined
  const fuente = e as Record<string, unknown>
  const limpias: Partial<Record<Tipo, string>> = {}
  for (const t of TIPOS) {
    const v = fuente[t]
    if (typeof v === 'string' && v.trim()) limpias[t] = v.trim().slice(0, MAX_ETIQUETA)
  }
  return Object.keys(limpias).length ? limpias : undefined
}

export function textoPerfil(p: Perfil): string {
  const etiquetas = limpiarEtiquetas(p.etiquetas)
  return JSON.stringify({
    nombre: p.nombre.trim().slice(0, 40), rubro: p.rubro, equipo: p.equipo, fiados: p.fiados,
    color: p.color === 'rojo' ? undefined : p.color,
    ...(marcaValida(p.marca) ? { marca: marcaValida(p.marca) } : {}),
    ...(fondoValido(p.fondo) ? { fondo: fondoValido(p.fondo) } : {}),
    ...(limpiarMedios(p.medios).length ? { medios: limpiarMedios(p.medios) } : {}),
    ...(limpiarMesas(p.mesas).length ? { mesas: limpiarMesas(p.mesas) } : {}),
    ...(limpiarCompra(p.compra) ? { compra: limpiarCompra(p.compra) } : {}),
    ...(limpiarRecibo(p.recibo) ? { recibo: limpiarRecibo(p.recibo) } : {}),
    ...(p.logo ? { logo: p.logo } : {}),
    ...(p.calle === false ? { calle: false } : {}),
    ...(p.comision === false ? { comision: false } : {}),
    ...(etiquetas ? { etiquetas } : {}),
    ...(p.proveedor?.trim() ? { proveedor: p.proveedor.trim().slice(0, MAX_PROVEEDOR) } : {}),
  })
}

/** El negocio principal, el de antes de las cuentas. A él nunca se le pregunta nada si ya tiene productos. */
const NEGOCIO_PRINCIPAL = 1

/** ¿La caja está recién estrenada? Sin perfil, meta ni ventas; y el negocio principal, además, sin productos. */
export function cajaPorEstrenar(
  e: { perfil?: string | null; meta: { valor: number }; hoy: { unidades: number }; ultimas: unknown[]; productos: unknown[] },
  negocioId: number,
): boolean {
  if (e.perfil || e.meta.valor !== 0 || e.hoy.unidades !== 0 || e.ultimas.length > 0) return false
  return e.productos.length === 0 || negocioId !== NEGOCIO_PRINCIPAL
}

/** ¿Atiende en mesas? Solo si el dueño las activó y tiene al menos una. */
export const usaMesas = (p: Perfil): boolean => (p.mesas?.length ?? 0) > 0

/** ¿Vende servicios (uñas, peluquería)? */
export const deServicios = (p: Perfil): boolean => RUBROS[p.rubro].servicios === true

/** ¿El equipo es de cajeros? Sin comisiones, premios ni carga: venden del inventario del local. */
export const deCaja = (p: Perfil): boolean => p.comision === false

/** "1 granizado", "3 granizados": la palabra del rubro con su plural. */
export function unidades(p: Perfil, n: number): string {
  const u = RUBROS[p.rubro].unidad
  return n + ' ' + u + (n === 1 ? '' : 's')
}

/** La palabra suelta, para frases armadas a mano. */
export function palabra(p: Perfil, plural = false): string {
  const u = RUBROS[p.rubro].unidad
  return plural ? u + 's' : u
}

/** El nombre propio que el dueño le puso al tipo; si no puso ninguno, el del rubro. */
export function etiquetaTipo(p: Perfil, t: Tipo): string {
  return p.etiquetas?.[t]?.trim() || RUBROS[p.rubro].etiquetas[t]
}

/** Los tipos que se le muestran a este negocio: los de su rubro más los que el dueño haya bautizado. */
export function tiposDelNegocio(p: Perfil): Tipo[] {
  const delRubro = RUBROS[p.rubro].tipos
  return delRubro ? TIPOS.filter(t => delRubro.includes(t) || !!p.etiquetas?.[t]?.trim()) : TIPOS
}

/** Lo mismo, sin esconder un tipo que ya tenga algún producto. */
export function tiposVisibles(p: Perfil, productos: readonly { tipo: Tipo }[] = []): Tipo[] {
  const delNegocio = tiposDelNegocio(p)
  return TIPOS.filter(t => delNegocio.includes(t) || productos.some(x => x.tipo === t))
}

/** Cómo se llama cada cosa de la carta: «sabor» en granizados, «producto» en los demás rubros. */
export function palabraItem(p: Perfil, plural = false): string {
  const w = RUBROS[p.rubro].item
  return plural ? (w.endsWith('r') ? w + 'es' : w + 's') : w
}

/** Iniciales para el monograma cuando el negocio no tiene logo: "Café Luna" → "CL". */
export function iniciales(nombre: string): string {
  const letras = nombre.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase())
  return letras.join('') || '·'
}

export const PerfilContexto = createContext<Perfil>(PERFIL_ANTIGUO)
export const usePerfil = () => useContext(PerfilContexto)

/**
 * Cambia el «granizado» y el «sabor» que quedaron escritos en un texto por la palabra del rubro del negocio.
 * En granizados el texto queda igual. Las dos palabras son masculinas, igual que «producto», así que los artículos no cambian.
 */
export function conPalabra(p: Perfil, texto: string): string {
  if (p.rubro === 'granizados') return texto
  return texto.replace(/\b(granizado|sabor)(es|s)?\b/gi, (hallada: string, base: string, final: string | undefined) => {
    const w = base.toLowerCase() === 'granizado' ? palabra(p) : palabraItem(p)
    const nueva = final ? w + 's' : w
    return hallada[0] === hallada[0].toUpperCase() ? nueva[0].toUpperCase() + nueva.slice(1) : nueva
  })
}

/** `t('Tus granizados de hoy')` en cualquier pantalla: devuelve el texto con la palabra del rubro. */
export function usePalabras(): (texto: string) => string {
  const p = usePerfil()
  return (texto: string) => conPalabra(p, texto)
}
