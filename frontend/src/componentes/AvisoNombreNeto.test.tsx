import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AvisoNombreNeto } from './AvisoNombreNeto'

describe('aviso: la caja ahora es Neto+', () => {
  const html = renderToStaticMarkup(<AvisoNombreNeto onCerrar={() => {}} />)

  it('muestra el nombre viejo que se va y el nuevo que llega', () => {
    expect(html).toContain('nn-viejo')
    expect(html).toContain('nn-nuevo')
    expect(html).toContain('Ahora se llama Neto+')
  })

  it('explica que es un producto de Antigravity y que no se pierde nada', () => {
    expect(html).toContain('Neto+ es un producto de Antigravity')
    expect(html).toContain('Solo cambió el nombre')
  })

  it('se cierra con un botón y es un diálogo accesible', () => {
    expect(html).toContain('Entendido')
    expect(html).toContain('role="dialog"')
  })
})
