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
  cara: 'M12 3a9 9 0 1 0 .1 0z M9 10v.01 M15 10v.01 M9 15c.7.8 1.8 1.3 3 1.3s2.3-.5 3-1.3',
  buscar: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z M21 21l-4.3-4.3',
  alerta: 'M12 3l10 18H2z M12 10v4 M12 17v.01',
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
export function Icono({ nombre }: { nombre: string }) {
  const { rubro } = usePerfil()
  // «vaso» quiere decir «el producto»: en granizados es el vaso de siempre, en los demás el dibujo del rubro
  const trazo = nombre === 'vaso' && rubro !== 'granizados' ? DIBUJOS_RUBRO[rubro].join(' ') : TRAZOS[nombre]
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
      width="15" height="15" style={{ verticalAlign: -2 }}>
      <path d={trazo} />
    </svg>
  )
}
