import { get, set } from 'idb-keyval'
import { useEffect, useState } from 'react'
import { api, sesion } from './api'

// Las fotos de los productos. Se recortan y achican en el celular antes de subirlas, y quedan guardadas aquí para que
// salgan sin señal. El producto solo lleva un número (`foto`) que cambia con cada foto: así se sabe cuándo pedirla.

const LADO = 320

interface Guardada { v: number; imagen: string }

const memoria = new Map<string, Guardada>()
const pidiendo = new Map<string, Promise<Guardada | null>>()

const clave = (id: number) => 'gz_foto:' + sesion.negocioId + ':' + id

/** La guardada si es de esa versión; si no, se pide al servidor. Sin señal queda la de antes (o ninguna). */
function traer(id: number, version: number): Promise<Guardada | null> {
  const k = clave(id)
  const marca = k + ':' + version
  let p = pidiendo.get(marca)
  if (p) return p
  p = (async () => {
    const antes = await get<Guardada>(k).catch(() => undefined)
    if (antes?.v === version) return antes
    const r = await api.verFoto(id).catch(() => null)
    if (!r?.imagen) return antes ?? null
    const nueva = { v: version, imagen: r.imagen }
    await set(k, nueva).catch(() => { /* sin espacio: se vuelve a pedir */ })
    return nueva
  })().then(g => {
    if (g) memoria.set(k, g)
    pidiendo.delete(marca)
    return g
  })
  pidiendo.set(marca, p)
  return p
}

/** La foto del producto como data URL, o null si no tiene (o todavía no llega). */
export function useFoto(id: number, version: number | null | undefined): string | null {
  const [, setLlego] = useState(0)
  const actual = version ? memoria.get(clave(id)) : undefined
  const alDia = actual?.v === version
  useEffect(() => {
    if (!version || alDia) return
    let vivo = true
    void traer(id, version).then(g => { if (vivo && g) setLlego(n => n + 1) })
    return () => { vivo = false }
  }, [id, version, alDia])
  return actual?.imagen ?? null
}

/** El cuadrado del centro de la foto: de dónde a dónde se recorta. */
export function recorte(ancho: number, alto: number): { x: number; y: number; lado: number } {
  const lado = Math.min(ancho, alto)
  return { x: Math.round((ancho - lado) / 2), y: Math.round((alto - lado) / 2), lado }
}

/** Recorta la foto en cuadrado y la achica a 320 px en JPEG (unos 30 KB). */
export function prepararFoto(archivo: Blob): Promise<string> {
  return new Promise((resolver, rechazar) => {
    const url = URL.createObjectURL(archivo)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      const r = recorte(img.naturalWidth, img.naturalHeight)
      const lienzo = document.createElement('canvas')
      lienzo.width = lienzo.height = Math.max(1, Math.min(LADO, r.lado))
      const ctx = lienzo.getContext('2d')
      if (!ctx) { rechazar(new Error('No se pudo leer la foto')); return }
      ctx.fillStyle = '#fff' // un PNG transparente no queda con fondo negro
      ctx.fillRect(0, 0, lienzo.width, lienzo.height)
      ctx.drawImage(img, r.x, r.y, r.lado, r.lado, 0, 0, lienzo.width, lienzo.height)
      resolver(lienzo.toDataURL('image/jpeg', 0.82))
    }
    img.onerror = () => { URL.revokeObjectURL(url); rechazar(new Error('Esa foto no se pudo abrir. Prueba con un PNG o JPG')) }
    img.src = url
  })
}
