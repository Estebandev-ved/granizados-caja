import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError, sesion } from './api'
import { comprobantesPendientes, subirComprobantes } from './comprobantes'

const guardado = vi.hoisted(() => new Map<string, unknown>())
vi.mock('idb-keyval', () => ({
  get: async (k: string) => structuredClone(guardado.get(k)),
  set: async (k: string, v: unknown) => { guardado.set(k, structuredClone(v)) },
}))

const DIA = 24 * 60 * 60 * 1000
const venceElPlan = () => vi.spyOn(api, 'subirComprobante').mockRejectedValue(new ApiError(402, 'venció'))
const quedan = async () => [...await comprobantesPendientes()]

describe('fotos de comprobantes que esperan', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-12-15T15:00:00Z'), toFake: ['Date'] })
    localStorage.clear()
    vi.spyOn(sesion, 'negocioId', 'get').mockReturnValue(1)
    const foto = { imagen: 'data:image/jpeg;base64,eA==', en: Date.now() }
    guardado.set('gz_comprobantes', { 'venta-1': foto, 'venta-2': foto })
  })
  afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); guardado.clear() })

  it('con el plan vencido no se pierden, y suben cuando renueva', async () => {
    const subir = venceElPlan()
    await subirComprobantes()
    expect(await quedan()).toEqual(['venta-1', 'venta-2'])

    subir.mockResolvedValue(undefined)
    await subirComprobantes()
    expect(await quedan()).toEqual([])
  })

  it('tampoco caducan si tarda más de 3 días en pagar', async () => {
    const subir = venceElPlan()
    await subirComprobantes()
    vi.setSystemTime(Date.now() + 10 * DIA)
    subir.mockResolvedValue(undefined)
    subir.mockClear()
    await subirComprobantes()
    expect(subir).toHaveBeenCalledTimes(2)
    expect(await quedan()).toEqual([])
  })

  it('sin plan de por medio siguen caducando a los 3 días', async () => {
    const subir = vi.spyOn(api, 'subirComprobante').mockRejectedValue(new TypeError('sin señal'))
    await subirComprobantes()
    vi.setSystemTime(Date.now() + 4 * DIA)
    subir.mockClear()
    await subirComprobantes()
    expect(subir).not.toHaveBeenCalled()
    expect(await quedan()).toEqual([])
  })

  it('una foto que el servidor rechaza de verdad se descarta', async () => {
    vi.spyOn(api, 'subirComprobante').mockRejectedValue(new ApiError(400, 'La foto llegó dañada'))
    await subirComprobantes()
    expect(await quedan()).toEqual([])
  })
})
