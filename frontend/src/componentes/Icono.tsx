import { usePerfil, type Rubro } from '../perfil'

const TRAZOS: Record<string, string> = {
  billete: 'M3 6h18v12H3z M7 6v12 M17 6v12 M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  grafico: 'M4 19h16 M8 19V9 M13 19V5 M18 19v-7',
  vaso: 'M6 4h12l-2 15H8z M6 4l1 4h10l1-4',
  ticket: 'M4 5h16v4a2 2 0 1 0 0 6v4H4v-4a2 2 0 1 0 0-6z',
  billetera: 'M3 7h15a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M16 12h3',
  trofeo: 'M8 4h8v5a4 4 0 1 1-8 0z M8 5H5a2 2 0 0 0 0 4h1 M16 5h3a2 2 0 0 1 0 4h-1 M10 15v3h4v-3 M8 21h8',
  reloj: 'M12 8v5l3 2 M12 3a9 9 0 1 0 .1 0z',
  celular: 'M8 3h8v18H8z M11 18h2',
  calendario: 'M4 5h16v15H4z M4 9h16 M8 3v4 M16 3v4',
  semana: 'M4 5h16v15H4z M4 9h16 M8 13h2 M8 17h2 M14 13h2 M14 17h2',
  caja: 'M3 8l9-5 9 5-9 5-9-5z M3 8v9l9 5 9-5V8 M12 13v9',
  candado: 'M6 11V7a6 6 0 1 1 12 0v4 M5 11h14v10H5z',
  sliders: 'M4 6h10 M4 12h6 M4 18h13 M17 4v4 M12 10v4 M20 16v4',
  campana: 'M6 16V11a6 6 0 1 1 12 0v5l2 2H4z M10 21h4',
  nuevo: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z',
  idea: 'M9 18h6 M10 21h4 M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z',
  estrella: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.7 1-5.9L3.5 9.7l5.9-.8z',
  calculadora: 'M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z M8 7h8v3H8z M8 14v.01 M12 14v.01 M16 14v.01 M8 17.5v.01 M12 17.5v.01 M16 17.5v.01',
  pantalla: 'M3 5h18v11H3z M8 20h8 M12 16v4',
  paleta: 'M12 3a9 9 0 1 0 0 18c1.2 0 2-.8 2-1.8 0-.5-.2-.9-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.4 17 3 12 3z M7.5 11v.01 M10 7.5v.01 M14.5 7.5v.01',
  etiqueta: 'M3 12V4h8l10 10-8 8z M7.5 8v.01',
  taza: 'M5 10h11v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z M16 11h1.5a2.5 2.5 0 0 1 0 5H16 M8.5 3.5v3 M12.5 3.5v3',
  equipo: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M2.5 20a6.5 6.5 0 0 1 13 0 M16 4.5a3.5 3.5 0 0 1 0 6.5 M18 14a6.5 6.5 0 0 1 3.5 6',
  check: 'M5 12.5l4.5 4.5L19 7',
  recibo: 'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6',
  casa: 'M4 11l8-7 8 7 M6 10v10h12V10 M10 20v-5h4v5',
  hielo: 'M12 3v18 M4.5 7.5l15 9 M19.5 7.5l-15 9 M9.5 4.5L12 7l2.5-2.5 M9.5 19.5L12 17l2.5 2.5',
  megafono: 'M4 10v4h3l8 4V6L7 10z M18 9.5a3.5 3.5 0 0 1 0 5',
  borrar: 'M9 6h11v12H9l-5-6z M12.5 9.5l5 5 M17.5 9.5l-5 5',
  mas: 'M12 5v14 M5 12h14',
  tarjeta: 'M3 6h18v12H3z M3 10h18 M6 15h4',
  banco: 'M3 9l9-5 9 5 M5 9v8 M10 9v8 M14 9v8 M19 9v8 M3 20h18',
  cara: 'M12 3a9 9 0 1 0 .1 0z M9 10v.01 M15 10v.01 M9 15c.7.8 1.8 1.3 3 1.3s2.3-.5 3-1.3',
  buscar: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z M21 21l-4.3-4.3',
  alerta: 'M12 3l10 18H2z M12 10v4 M12 17v.01',
  fuego: 'M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.2 2-4 0 1.8 1 2.5 2 2.5C11.5 9.5 11 6 12 3z',
  clip: 'M20 11.5l-7.8 7.8a5 5 0 0 1-7-7l8.3-8.3a3.3 3.3 0 0 1 4.7 4.7L9.8 17a1.7 1.7 0 0 1-2.4-2.4L14.6 7.4',
  regalo: 'M4 11h16v9H4z M3 7h18v4H3z M12 7v13 M12 7c-1-3-5-3-4.5-.5.3 1 2.5.5 4.5.5z M12 7c1-3 5-3 4.5-.5-.3 1-2.5.5-4.5.5z',
  rayo: 'M13 2L4 14h7l-1 8 9-12h-7z',
  camara: 'M4 8h3l2-3h6l2 3h3v11H4z M12 17a3.5 3.5 0 1 0 .1 0z',
  campanaoff: 'M6 17h12l-1.5-2V11a4.5 4.5 0 0 0-9 0v4z M10 20a2 2 0 0 0 4 0 M4 4l16 16',
  corazon: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z',
  dedo: 'M9 11V5a1.5 1.5 0 0 1 3 0v6 M12 10.5a1.5 1.5 0 0 1 3 0 M15 11.5a1.5 1.5 0 0 1 3 0V16a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-3l-2-3.5a1.5 1.5 0 0 1 2.5-1.5L9 15',
  imagen: 'M4 5h16v14H4z M4 16l4.5-4.5 4 4 3-3L20 17 M15.5 9.5h.01',
  limpiar: 'M19.5 4.5l-7 7 M9.5 10l4.5 4.5 M9.5 10c-1.5 1.5-3.5 2-6 2 0 4.5 3.5 8 8 8 0-2.5.5-4 2.5-5.5 M7.5 15.5l2 2',
  descargar: 'M12 4v11 M7.5 10.5L12 15l4.5-4.5 M5 19h14',
  diana: 'M12 3a9 9 0 1 0 .1 0z M12 8a4 4 0 1 0 .1 0z M12 12v.01',
  carrito: 'M3 4h2.5l2 11h10l2-8H7 M9 20v.01 M17 20v.01',
  cerrar: 'M6 6l12 12 M18 6L6 18',
  camion: 'M2 8h11v8H4a2 2 0 0 1-2-2z M13 11h4l3 3v2h-3 M7 18v.01 M18 18v.01',
  moneda: 'M12 4a8 8 0 1 0 .1 0z M9 9.5h4 M9 14.5h4 M12 7v10',
  flecha: 'M9 14l-5-5 5-5 M4 9h11a5 5 0 0 1 5 5v1',
  refrescar: 'M4 12a8 8 0 0 1 13.66-5.66 M18 4v4h-4 M20 12a8 8 0 0 1-13.66 5.66 M6 20v-4h4',
  instalar: 'M12 3v12 M7 10l5 5 5-5 M5 21h14',
  compartir: 'M12 16V4 M8 8l4-4 4 4 M6 12v7a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-7',
  mapa: 'M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z M12 8.5a2.5 2.5 0 1 0 .1 0z',
  sonido: 'M4 9v6h4l5 4V5L8 9z M16.5 9a4.5 4.5 0 0 1 0 6 M19 6.5a8 8 0 0 1 0 11',
  salir: 'M9 4H5v16h4 M16 8l4 4-4 4 M20 12H9',
  persona: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21a8 8 0 0 1 16 0',
  cuadrado: 'M8 4h8a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
}

/** El dibujo del producto según el rubro: sale en las tarjetas, en la pestaña Vender y donde antes iba un vaso. */
export const DIBUJOS_RUBRO: Record<Rubro, string[]> = {
  // Copa con pitillo
  granizados: ['M4 4h16l-6.5 8v6h3M13.5 12v6h-3', 'M6.5 8h11'],
  // Pocillo humeante
  cafe: ['M5 10h11v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z', 'M16 11h1.5a2.5 2.5 0 0 1 0 5H16', 'M8.5 3.5v3M12.5 3.5v3'],
  // Hamburguesa
  comida: ['M4 10a8 6 0 0 1 16 0z', 'M3.5 13.5h17', 'M4.5 17h15a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3z'],
  // Frasco de esmalte
  belleza: ['M9.5 3h5v7h-5z', 'M7 13a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3z', 'M10 15.5h4'],
  // Ovillo de lana
  artesanias: ['M11 4a8 8 0 1 0 .1 0z', 'M4.5 7.5c5 1 10.5 6 11.5 11', 'M8 4.8c5 1 9.5 5.5 10.6 10.4', 'M3.2 12.5c3.5 0 7.5 3.5 8 7.4', 'M17.5 18.5c1 1.5 2.5 2 4 1.5'],
  // Camiseta
  tienda: ['M8 4l-5 4 2.5 3L8 9.5V20h8V9.5l2.5 1.5L21 8l-5-4c-.5 1.5-2 2.5-4 2.5S8.5 5.5 8 4z'],
  // Bolsa de compras
  otro: ['M5 8h14l-1 12H6z', 'M9 8V6.5a3 3 0 0 1 6 0V8'],
}

/** Set chico de íconos lineales para tarjetas y encabezados, mismo estilo del nav de abajo. */
export function Icono({ nombre, tam = 15 }: { nombre: string; tam?: number }) {
  const { rubro } = usePerfil()
  // «vaso» quiere decir «el producto»: en granizados es el vaso de siempre, en los demás el dibujo del rubro
  const trazo = nombre === 'vaso' && rubro !== 'granizados' ? DIBUJOS_RUBRO[rubro].join(' ') : TRAZOS[nombre]
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
      width={tam} height={tam} style={{ verticalAlign: -2 }}>
      <path d={trazo} />
    </svg>
  )
}
