import { sesion } from './api'
import type { Perfil } from './perfil'

/**
 * Lo que cambió en la caja, para contárselo al dueño cuando se actualiza. Va de lo más nuevo a lo más viejo.
 * Cada vez que se publique algo que el dueño note, se agrega una entrada ARRIBA con un id que ordene después de la anterior
 * (fecha, y .1 .2 si hay varias el mismo día). No nombres negocios ni clientes: esto lo ven todos.
 */
export interface Novedad {
  id: string
  titulo: string
  /** `icono` es el nombre de un dibujo de `Icono` (nada de emojis). */
  items: { icono: string; texto: string; /** Solo se muestra a quien le sirve. */ si?: (p: Perfil) => boolean }[]
}

export const NOVEDADES: Novedad[] = [
  {
    id: '2026-12-20b',
    titulo: 'Caja por mesas',
    items: [
      { icono: 'casa', texto: '¿Atiendes en mesas? Actívalo en Ajustes → Perfil → «Atiendo en mesas», escoge cuántas tienes y listo.' },
      { icono: 'caja', texto: 'En Vender tocas la mesa y lo que piden: la cuenta queda abierta hasta que cobres.' },
      { icono: 'grafico', texto: 'En Reportes → Mesas ves cuánto deja cada mesa, cuál es la mejor, cuánto gasta cada cuenta y qué se pide más.' },
    ],
  },
  {
    id: '2026-12-20a',
    titulo: 'Tus trabajadores entran con un enlace',
    items: [
      { icono: 'equipo', texto: 'En Ajustes → Equipo, toca a un trabajador y «Enviar enlace de acceso»: lo toca una vez en su celular y queda adentro de tu negocio, sin escribir nada.', si: p => p.equipo !== false },
      { icono: 'candado', texto: 'Cada celular queda amarrado a su negocio: el PIN de un trabajador ya no puede caer en la caja de otro.' },
    ],
  },
  {
    id: '2026-12-16c',
    titulo: 'Fotos, recibo completo y arrancar en limpio',
    items: [
      { icono: 'imagen', texto: 'Ponle foto a tus productos (Ajustes → Productos y precios) y reconócelos de un vistazo al vender.' },
      { icono: 'recibo', texto: 'El recibo sale con toda la compra, no solo con un producto.' },
      { icono: 'limpiar', texto: '¿Estabas ensayando? En Ajustes → «Arrancar en limpio» borras las ventas de prueba y empiezas de cero con tus productos. Solo sale las primeras dos semanas.' },
    ],
  },
  {
    id: '2026-12-16b',
    titulo: 'El gasto, a un toque',
    items: [
      { icono: 'recibo', texto: 'El botón «Gasto» ahora está abajo, en la barra: lo tocas desde cualquier pantalla y anotas.' },
    ],
  },
  {
    id: '2026-12-16',
    titulo: 'Anota cualquier movimiento desde un solo lado',
    items: [
      { icono: 'recibo', texto: 'El botón de gastos ya no es solo para gastos: también anotas la plata que entró, la que pasaste de un lugar a otro y lo que te pagaste, con el mismo teclado. Ahí mismo ves tus movimientos.' },
    ],
  },
  {
    id: '2026-12-15',
    titulo: 'Te contamos qué cambia y tú nos cuentas qué falta',
    items: [
      { icono: 'nuevo', texto: 'Cada vez que la caja se actualice, aquí te decimos qué cambió.' },
      { icono: 'recibo', texto: 'Anotar un gasto es más fácil: toca «Gasto» en la barra de abajo, escribe el monto con el teclado y escoge la categoría. La caja se acuerda de la última y de dónde sacaste la plata, y repites un gasto de antes con un toque.' },
      { icono: 'paleta', texto: 'Tu caja puede llevar los colores de tu marca: Ajustes → Mi negocio → Editar → «Los colores de tu marca». Escoges tu color y un fondo suave.' },
      { icono: 'tarjeta', texto: 'Cobra también con Daviplata, Bancolombia, tarjeta y más: en Vender toca «Agregar medio de pago» y escoge los que uses. Nequi y efectivo ahora llevan su logo.' },
      { icono: 'recibo', texto: 'Imprime el recibo de una venta: tócala en Hoy y escoge «Imprimir recibo». Pon tu NIT, dirección y mensaje en Ajustes → Recibo para imprimir.' },
      { icono: 'camion', texto: 'Pedido al proveedor a tu manera: cuéntanos cómo le compras y cada cuánto, o apágalo si no lo usas (Ajustes → Pedido al proveedor).' },
      { icono: 'moneda', texto: 'Mi plata ahora se explica sola: dónde está tu plata, cuánta es libre para gastar y qué significa cada cosa.' },
      { icono: 'idea', texto: 'Ahora puedes contarnos qué te gustaría que tuviera: Ajustes → Novedades y sugerencias. Nos llega directo.' },
    ],
  },
  {
    id: '2026-12-14.3',
    titulo: 'Para usarla en el computador',
    items: [
      { icono: 'estrella', texto: 'En Hoy ves tu producto estrella: el que más se vende hoy, en la semana o en el mes.' },
      { icono: 'calculadora', texto: 'Las vueltas ya salen también en «Varios a la vez», y puedes escribir con cuánto te pagan.' },
      { icono: 'pantalla', texto: 'En el computador el PIN se escribe con el teclado, Esc cierra las ventanas y lo que vas cobrando queda a la derecha.' },
    ],
  },
  {
    id: '2026-12-14.2',
    titulo: 'Tu logo, tus colores y promos por producto',
    items: [
      { icono: 'paleta', texto: 'Pon tu logo y escoge entre 12 colores: Ajustes → Editar.' },
      { icono: 'etiqueta', texto: 'Una promo ahora puede valer solo para los productos que escojas.' },
    ],
  },
  {
    id: '2026-12-14.1',
    titulo: 'Más tipos de negocio',
    items: [
      { icono: 'taza', texto: 'Lo que se prepara al momento no lleva inventario: ni «Agotado» ni avisos de stock bajo.', si: p => p.rubro !== 'granizados' },
      { icono: 'moneda', texto: 'Sacar mis costos: te enseña cuánto te cuesta cada producto y a qué precio venderlo (Ajustes).' },
      { icono: 'billete', texto: 'Impuestos: si cobras IVA o impuesto al consumo, la caja separa lo que debes (Ajustes → Impuestos).' },
      { icono: 'equipo', texto: 'Tu equipo puede ser de cajeros, sin comisiones ni premios.', si: p => p.equipo },
    ],
  },
]

/** Lo que estamos pensando. No es una promesa: sirve para que cada quien diga cuál le serviría y así decidimos qué sigue. */
export interface Pendiente { id: string; titulo: string; detalle: string }

export const PROXIMAMENTE: Pendiente[] = [
  { id: 'recibo-whatsapp', titulo: 'Recibo por WhatsApp', detalle: 'Mandarle el recibo a tu cliente sin imprimir.' },
  { id: 'fotos', titulo: 'Fotos de tus productos', detalle: 'Para reconocerlos más rápido al vender.' },
  { id: 'sellos', titulo: 'Sellos de fidelidad', detalle: 'Tus clientes suman compras y ganan un regalo.' },
  { id: 'anticipado', titulo: 'Pedidos anticipados', detalle: 'Tu cliente pide y paga por Nequi antes de llegar.' },
  { id: 'publicar', titulo: 'Publicar lo que tienes hoy', detalle: 'Un toque y sale en WhatsApp o Instagram.' },
  { id: 'prediccion', titulo: 'Cuánto preparar o pedir', detalle: 'Según el día de la semana y lo que has vendido.' },
]

/** Cómo queda guardado el «me sirve» de uno de la lista: así se sabe cuáles ya marcó sin guardar nada más. */
export const textoMeSirve = (p: Pendiente) => 'Me sirve: ' + p.titulo

export const claveNovedades = () => 'gz_novedades:' + sesion.negocioId

/** Las que este negocio todavía no ha visto (con algo que mostrarle), las más nuevas primero y máximo `max`. */
export function novedadesSinVer(visto: string | null, perfil: Perfil, max = 2, lista: Novedad[] = NOVEDADES): Novedad[] {
  return paraPerfil(lista.filter(n => !visto || n.id > visto), perfil).slice(0, max)
}

/** Las novedades con solo los puntos que le sirven a este negocio; las que quedan vacías se saltan. */
export function paraPerfil(lista: Novedad[], perfil: Perfil): Novedad[] {
  return lista
    .map(n => ({ ...n, items: n.items.filter(i => !i.si || i.si(perfil)) }))
    .filter(n => n.items.length > 0)
}

export function novedadesVistas(): string | null {
  try { return localStorage.getItem(claveNovedades()) } catch { return null }
}

export function marcarNovedadesVistas(lista: Novedad[] = NOVEDADES) {
  try { localStorage.setItem(claveNovedades(), lista[0].id) } catch { /* sin almacenamiento: la vuelve a mostrar */ }
}
