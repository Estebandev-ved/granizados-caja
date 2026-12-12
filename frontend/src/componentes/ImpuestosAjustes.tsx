import { useState } from 'react'
import { ANIO_NORMA, TARIFAS_COMUNES, TOPE_PESOS, UVT, TOPE_UVT, nombreImpuesto, sugerirImpuesto, type ConfigImpuesto, type TipoImpuesto } from '../impuestos'
import { pesos } from '../formato'
import type { Rubro } from '../perfil'

const OPCIONES: { tipo: TipoImpuesto; titulo: string; detalle: string; tarifa: number }[] = [
  { tipo: 'NINGUNO', titulo: 'No cobro impuestos', detalle: 'Los precios son solo tuyos', tarifa: 0 },
  { tipo: 'CONSUMO', titulo: 'Impuesto al consumo', detalle: 'Restaurantes, cafeterías, panaderías (8 %)', tarifa: 8 },
  { tipo: 'IVA', titulo: 'IVA', detalle: 'La mayoría de productos (19 %)', tarifa: 19 },
]

/** Ajustes → Impuestos: el dueño escoge si sus precios ya llevan IVA o impuesto al consumo, y de cuánto. */
export function ImpuestosAjustes({ actual, rubro, onGuardar }: {
  actual: ConfigImpuesto
  rubro: Rubro
  onGuardar: (cfg: ConfigImpuesto) => Promise<void>
}) {
  const [tipo, setTipo] = useState<TipoImpuesto>(actual.tipo)
  const [tarifa, setTarifa] = useState(actual.tarifa)
  const [guardando, setGuardando] = useState(false)
  const sugerencia = sugerirImpuesto(rubro)

  const escoger = (t: TipoImpuesto, tarifaSugerida: number) => {
    setTipo(t)
    setTarifa(t === 'NINGUNO' ? 0 : t === actual.tipo ? actual.tarifa : tarifaSugerida)
  }

  return (
    <>
      <p className="ayuda">
        Tus precios ya son los que paga el cliente. Si llevan impuesto, la app lo <b>saca de cada venta</b> para decirte cuánto
        le debes a la DIAN, y no lo cuenta como ganancia.
      </p>

      <div className="opciones">
        {OPCIONES.map(o => (
          <button key={o.tipo} type="button" className={'opcion' + (tipo === o.tipo ? ' on' : '')} aria-pressed={tipo === o.tipo}
            onClick={() => escoger(o.tipo, o.tarifa)}>
            <b>{o.titulo}</b><small>{o.detalle}</small>
          </button>
        ))}
      </div>

      {tipo !== 'NINGUNO' && (
        <>
          <span className="campo-etiqueta">Porcentaje general ({nombreImpuesto(tipo)})</span>
          <div className="chips">
            {TARIFAS_COMUNES.filter(t => t > 0).map(t => (
              <button key={t} type="button" className={tarifa === t ? 'on' : ''} onClick={() => setTarifa(t)}>{t} %</button>
            ))}
          </div>
          <p className="mut" style={{ margin: '6px 0 0' }}>
            A un producto que sea distinto (por ejemplo, uno excluido) le pones su propio porcentaje cuando lo editas.
          </p>
        </>
      )}

      <div className="aviso-ley">
        <b>Lo que dice la ley ({ANIO_NORMA}), en corto</b>
        <ul>
          <li>El IVA general es del 19 %. Algunos productos van al 5 % y otros son excluidos (0 %).</li>
          <li>Los restaurantes, cafeterías y panaderías cobran impuesto al consumo del 8 % en vez de IVA. Las franquicias facturan IVA.</li>
          <li>
            Si el año pasado vendiste menos de {TOPE_UVT.toLocaleString('es-CO')} UVT ({pesos(TOPE_PESOS)}, con la UVT en {pesos(UVT)})
            normalmente no eres responsable de IVA, y entonces no cobras impuesto. Tu caso puede tener otras condiciones.
          </li>
          <li>Los licores tienen impuestos propios que cambian por departamento.</li>
          <li><b>Esta caja no factura.</b> Para la DIAN sigue la factura electrónica (o el documento equivalente del POS) de tu sistema de facturación.</li>
        </ul>
        <small>Es una guía, no asesoría tributaria: confírmalo con tu contador.</small>
      </div>

      {tipo === 'NINGUNO' && sugerencia.tipo !== 'NINGUNO' && (
        <p className="mut">{sugerencia.razon}</p>
      )}

      <button type="button" className="big primario" disabled={guardando}
        onClick={async () => { setGuardando(true); try { await onGuardar({ tipo, tarifa }) } finally { setGuardando(false) } }}>
        {guardando ? 'Guardando…' : 'Guardar'}
      </button>
    </>
  )
}
