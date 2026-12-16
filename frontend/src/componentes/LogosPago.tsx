import { infoMedio } from '../medios'
import { Icono } from './Icono'

/** Distintivo de Nequi: la «n» en rosa sobre blanco (se ve bien sobre el botón rosa). Para poner el logo oficial, cámbialo aquí. */
export function LogoNequi({ tam = 28 }: { tam?: number }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#ffffff" />
      <path d="M10 23V12.5M10 16a5.5 5.5 0 0 1 12 0V23" fill="none" stroke="#da0081" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** Un billete colombiano (dibujo propio, sin imitar uno real): marco, óvalo del retrato y el valor en la esquina. */
export function BilleteCOP({ tam = 28 }: { tam?: number }) {
  return (
    <svg width={tam * 1.7} height={tam} viewBox="0 0 48 28" aria-hidden="true">
      <rect x="1" y="1" width="46" height="26" rx="4" fill="#f4ebc8" stroke="#bda55a" strokeWidth="1.6" />
      <rect x="4" y="4" width="40" height="20" rx="2.5" fill="none" stroke="#bda55a" strokeWidth="1" strokeDasharray="2 1.4" />
      <ellipse cx="24" cy="14" rx="6.2" ry="7.6" fill="#d8c27c" stroke="#a88f3f" strokeWidth="1" />
      <circle cx="24" cy="11.5" r="2.3" fill="#a88f3f" />
      <path d="M19.4 20.6c.9-3.2 8.3-3.2 9.2 0" fill="#a88f3f" />
      <circle cx="9.5" cy="14" r="3.4" fill="none" stroke="#a88f3f" strokeWidth="1.2" />
      <text x="9.5" y="15.7" textAnchor="middle" fontSize="4.6" fontWeight="800" fill="#7a6624" fontFamily="sans-serif">$</text>
      <text x="40" y="9.4" textAnchor="end" fontSize="4.6" fontWeight="800" fill="#7a6624" fontFamily="sans-serif">50.000</text>
    </svg>
  )
}

/** El sello de un medio de pago: el del catálogo (color de la marca y su sigla o dibujo) o uno propio con la inicial. */
export function LogoMedio({ nombre, tam = 26 }: { nombre: string; tam?: number }) {
  const m = infoMedio(nombre)
  return (
    <span className="logo-medio" aria-hidden="true"
      style={{ width: tam, height: tam, background: m.color, color: m.texto, fontSize: Math.round(tam * (m.sigla && m.sigla.length > 1 ? 0.4 : 0.5)) }}>
      {m.icono ? <Icono nombre={m.icono} tam={Math.round(tam * 0.62)} /> : m.sigla}
    </span>
  )
}
