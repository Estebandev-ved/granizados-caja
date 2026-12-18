import { useEffect } from 'react'
import { LogoNoma } from './LogoNoma'

/**
 * «Caja» se va y llega «Neto+»: una animación corta (unos 3 segundos) y la explicación de que es un producto de Antigravity.
 * La animación es solo CSS (`.nn-*` en estilos.css); con «reducir movimiento» sale el resultado final sin moverse.
 */
export function AvisoNombreNeto({ onCerrar }: { onCerrar: () => void }) {
  // En un computador, Esc también lo cierra
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar() }
    window.addEventListener('keydown', alTeclear)
    return () => window.removeEventListener('keydown', alTeclear)
  }, [onCerrar])

  return (
    <div className="nn-fondo" role="dialog" aria-modal="true" aria-labelledby="nn-titulo">
      <div className="nn-tarjeta">
        <span className="nn-chip">Tu caja cambió de nombre</span>

        <div className="nn-escena" aria-hidden="true">
          <span className="nn-viejo">Caja<i /></span>
          <span className="nn-nuevo">Neto<b>+</b></span>
        </div>

        <h2 id="nn-titulo" className="nn-titulo nn-aparece nn-a1">Ahora se llama Neto+</h2>
        <p className="nn-texto nn-aparece nn-a2">
          Es la misma de siempre: tus ventas, tu inventario y tu plata siguen donde estaban. Solo cambió el nombre.
        </p>

        <div className="nn-familia nn-aparece nn-a3">
          <LogoNoma tamano={38} />
          <div>
            <b>Neto+ es un producto de Antigravity</b>
            <small>
              Antigravity es la plataforma de tu negocio: además de Neto+, tiene el bot que atiende tu WhatsApp con inteligencia artificial
              y el panel donde ves todos tus números.
            </small>
          </div>
        </div>

        <button type="button" className="big primario nn-aparece nn-a4" onClick={onCerrar} autoFocus>Entendido</button>
      </div>
    </div>
  )
}
