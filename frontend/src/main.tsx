import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './estilos.css'
import { adoptarTokenDeLaUrl, canjearInvitacionDeLaUrl } from './accesoExterno'

// Si llegó desde Antigravity con su token, se guarda antes de pintar la app
adoptarTokenDeLaUrl()

// Si un trabajador abrió el enlace que le mandó el dueño, entra a su negocio antes de pintar la app
canjearInvitacionDeLaUrl().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
