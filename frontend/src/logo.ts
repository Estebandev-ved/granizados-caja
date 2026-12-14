import { useEffect, useState } from 'react'
import { api, sesion } from './api'

// El logo del emprendimiento. Se achica en el celular antes de subirlo y queda guardado aquí para que salga sin señal.
// El perfil solo lleva un número (`logo`) que cambia cada vez que se pone uno nuevo: así cada celular sabe cuándo pedirlo.

const LADO = 256
/** El servidor recibe hasta 200 KB; en base64 eso son unos 260 mil caracteres. */
const MAX_TEXTO = 260_000

function clave(): string {
  return 'gz_logo:' + sesion.negocioId
}

function guardado(): { v: number; imagen: string } | null {
  try {
    const g = JSON.parse(localStorage.getItem(clave()) ?? 'null') as { v: number; imagen: string } | null
    return g && typeof g.imagen === 'string' && g.imagen.startsWith('data:image/') ? g : null
  } catch {
    return null
  }
}

export function recordarLogo(v: number, imagen: string): void {
  try { localStorage.setItem(clave(), JSON.stringify({ v, imagen })) } catch { /* sin espacio: se vuelve a pedir */ }
}

/** El logo del negocio como data URL, o null si no tiene. */
export function useLogo(version: number | undefined): string | null {
  const [, setLlego] = useState(0)
  const actual = guardado()
  const alDia = actual?.v === version
  useEffect(() => {
    if (!version || alDia) return
    let vivo = true
    api.verLogo().then(r => {
      if (!vivo || !r.imagen) return
      recordarLogo(version, r.imagen)
      setLlego(n => n + 1)
    }).catch(() => { /* sin señal: queda el de antes o las iniciales */ })
    return () => { vivo = false }
  }, [version, alDia])
  return version ? actual?.imagen ?? null : null
}

/** Achica la foto a 256 px. PNG para conservar la transparencia; si pesa mucho, JPEG con fondo blanco. */
export function prepararLogo(archivo: Blob): Promise<string> {
  return new Promise((resolver, rechazar) => {
    const url = URL.createObjectURL(archivo)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      const escala = Math.min(1, LADO / Math.max(img.naturalWidth, img.naturalHeight))
      const lienzo = document.createElement('canvas')
      lienzo.width = Math.max(1, Math.round(img.naturalWidth * escala))
      lienzo.height = Math.max(1, Math.round(img.naturalHeight * escala))
      const ctx = lienzo.getContext('2d')
      if (!ctx) { rechazar(new Error('No se pudo leer la foto')); return }
      ctx.drawImage(img, 0, 0, lienzo.width, lienzo.height)
      const png = lienzo.toDataURL('image/png')
      if (png.length <= MAX_TEXTO) { resolver(png); return }
      ctx.globalCompositeOperation = 'destination-over'
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, lienzo.width, lienzo.height)
      resolver(lienzo.toDataURL('image/jpeg', 0.85))
    }
    img.onerror = () => { URL.revokeObjectURL(url); rechazar(new Error('Esa foto no se pudo abrir. Prueba con un PNG o JPG')) }
    img.src = url
  })
}
