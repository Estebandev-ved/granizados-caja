import { useState } from 'react'
import { MAX_RECIBO, limpiarRecibo, type DatosRecibo } from '../recibo'
import type { Perfil } from '../perfil'

/** Los datos que salen en el recibo impreso: NIT, dirección, teléfono y el mensaje de abajo. */
export function ReciboAjustes({ perfil, onGuardar }: { perfil: Perfil; onGuardar: (p: Perfil) => Promise<void> }) {
  const [d, setD] = useState<DatosRecibo>(perfil.recibo ?? {})
  const [guardando, setGuardando] = useState(false)
  const nuevo = limpiarRecibo(d)
  const cambio = JSON.stringify(nuevo ?? null) !== JSON.stringify(perfil.recibo ?? null)
  const campo = (k: keyof DatosRecibo, etiqueta: string, ejemplo: string) => (
    <div className="campo" key={k}>
      <label htmlFor={'recibo-' + k}>{etiqueta}</label>
      <input id={'recibo-' + k} maxLength={MAX_RECIBO[k]} value={d[k] ?? ''} placeholder={ejemplo} onChange={e => setD(p => ({ ...p, [k]: e.target.value }))} />
    </div>
  )
  return (
    <div className="recibo-ajustes">
      <p className="ayuda">Al tocar una venta en Hoy puedes imprimir su recibo (en una impresora de tickets o en una hoja). Esto es lo que sale arriba y abajo. <b>Es un comprobante de venta, no una factura electrónica.</b></p>
      {campo('nit', 'NIT o cédula (opcional)', 'Ej: 900.123.456-7')}
      {campo('direccion', 'Dirección (opcional)', 'Ej: Cra 10 # 20-30, local 2')}
      {campo('telefono', 'Teléfono (opcional)', 'Ej: 300 123 4567')}
      {campo('pie', 'Mensaje al final', 'Gracias por tu compra')}
      <button type="button" className="big primario" disabled={guardando || !cambio}
        onClick={async () => { setGuardando(true); try { await onGuardar({ ...perfil, recibo: nuevo }) } finally { setGuardando(false) } }}>
        {guardando ? 'Guardando…' : cambio ? 'Guardar' : 'Sin cambios'}
      </button>
    </div>
  )
}
