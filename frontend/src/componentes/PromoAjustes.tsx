import { useState } from 'react'
import { diaBogota } from '../estadoLocal'
import { aEntero, pesos } from '../formato'
import {
  leerPromos, MAX_NOMBRE_PROMO, MAX_PROMOS, nombrePromo, PROMO_INICIAL, promoVigente, rentabilidad, serializarPromos,
  textoDias, type Promo, type Rentabilidad, type TarifasEquipo,
} from '../promo'
import { etiquetaTipo, tiposVisibles, usePalabras, usePerfil } from '../perfil'
import type { Param, Producto, Tipo } from '../tipos'
import { CampoNumero } from './CampoNumero'
import { Icono } from './Icono'
import { Sheet } from './Sheet'

const LETRAS_DIAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

type Duracion = 'hoy' | 'siempre' | 'dias'

/** Las tarifas del equipo tal como están en Ajustes → Equipo. */
export function tarifasDe(params: readonly Param[]): TarifasEquipo {
  const v = (c: string) => aEntero(params.find(p => p.clave === c)?.valor ?? '')
  return { NORMAL: v('COMISION_NORMAL'), CREMOSO: v('COMISION_CREMOSO'), GRANDE: v('COMISION_GRANDE'), CERVEZA: v('COMISION_CERVEZA'), PROMO: v('COMISION_PROMO') }
}

function cuandoCorre(p: Promo): string {
  return p.dias.length ? 'los ' + textoDias(p.dias) : p.soloHoy ? 'solo hoy' : 'todos los días'
}

const VEREDICTO: Record<Rentabilidad['veredicto'], { texto: string; clase: string }> = {
  bien: { texto: 'Te sale rentable', clase: 'ok' },
  justo: { texto: 'Te deja muy poquito', clase: 'aviso-tag' },
  pierde: { texto: 'Pierdes plata', clase: 'mal' },
  'sin-datos': { texto: 'Falta el costo', clase: '' },
}

/**
 * Las promos, a tu gusto (hasta 8 a la vez, también combos mixtos como 1 cremoso + 1 normal): cuántos, a cuánto, a qué tamaños, cómo se llaman y cuándo corren.
 * Cada una dice si te sale rentable después de pagarle al trabajador. Se guardan en el servidor: Vender las aplica
 * en tu celular y en el de cada trabajador.
 */
export function PromoAjustes({ valor, productos, params, onGuardar, avisar }: {
  /** Lo que hay guardado en el servidor (JSON, vacío si no hay). */
  valor: string
  productos: Producto[]
  params: Param[]
  onGuardar: (json: string) => Promise<void>
  avisar: (m: string) => void
}) {
  const perfil = usePerfil()
  const promos = leerPromos(valor)
  const tarifas = tarifasDe(params)
  const costoEmpaque = aEntero(params.find(p => p.clave === 'COSTO_EMPAQUE')?.valor ?? '')
  // null = cerrado; -1 = una nueva; si no, la posición de la que se edita
  const [editando, setEditando] = useState<number | null>(null)

  const guardarLista = async (lista: Promo[], mensaje: string) => {
    try {
      await onGuardar(serializarPromos(lista))
      setEditando(null)
      avisar(mensaje)
    } catch (e) {
      avisar('⚠️ ' + (e instanceof Error ? e.message : 'No se pudo guardar'))
    }
  }

  return (
    <>
      <div className="list">
        <h3><Icono nombre="ticket" /> Promociones</h3>
        {promos.map((p, i) => {
          const r = rentabilidad(p, productos, tarifas, costoEmpaque)
          const vigente = promoVigente(p)
          return (
            <div className="config-fila clic" key={i} onClick={() => setEditando(i)}>
              <span className="config-icono"><Icono nombre="ticket" /></span>
              <div className="sabor-info">
                <b>{nombrePromo(p, pesos)}</b>
                <div className="sabor-pie">
                  <span className="mut">
                    {p.tipos.map(t => etiquetaTipo(perfil, t).toLowerCase()).join(', ')} · {cuandoCorre(p)}
                  </span>
                </div>
                <span className={'eq-tag ' + VEREDICTO[r.veredicto].clase}>{VEREDICTO[r.veredicto].texto}</span>
              </div>
              <span className="config-valor">{vigente ? 'Prendida hoy' : p.activa && p.dias.length ? 'Programada' : 'Apagada'}</span>
            </div>
          )
        })}
        {!promos.length && <p className="mut">No tienes promociones. Crea una y Vender la cobra sola.</p>}
        {promos.length < MAX_PROMOS && (
          <button className="big ghost" style={{ marginTop: 8 }} onClick={() => setEditando(-1)}>＋ Agregar una promo</button>
        )}
        <p className="ayuda">Pueden correr varias a la vez: Vender le cobra al cliente la combinación más barata. Le llegan al celular de cada trabajador y valen también en la calle.</p>
      </div>

      <Sheet abierto={editando !== null} onCerrar={() => setEditando(null)}>
        {editando !== null && (
          <FormPromo
            inicial={editando >= 0 ? promos[editando] : { ...PROMO_INICIAL, activa: true, soloHoy: false }}
            nueva={editando < 0} productos={productos} tarifas={tarifas} costoEmpaque={costoEmpaque}
            onGuardar={p => {
              const lista = editando >= 0 ? promos.map((x, i) => (i === editando ? p : x)) : [...promos, p]
              void guardarLista(lista, p.activa ? '✓ Promo ' + nombrePromo(p, pesos) + ' guardada' : '✓ Promo guardada, apagada')
            }}
            onQuitar={editando >= 0 ? () => void guardarLista(promos.filter((_, i) => i !== editando), '✓ Promo quitada') : undefined} />
        )}
      </Sheet>
    </>
  )
}

function FormPromo({ inicial, nueva, productos, tarifas, costoEmpaque, onGuardar, onQuitar }: {
  inicial: Promo
  nueva: boolean
  productos: Producto[]
  tarifas: TarifasEquipo
  /** Logo y pitillo por granizado (`COSTO_EMPAQUE`): también cuestan en cada uno del combo. */
  costoEmpaque: number
  onGuardar: (p: Promo) => void
  onQuitar?: () => void
}) {
  const pal = usePalabras()
  const perfil = usePerfil()
  // La cerveza no entra en combos
  const opciones = tiposVisibles(perfil, productos).filter(t => t !== 'CERVEZA')
  const [activa, setActiva] = useState(nueva || (inicial.activa && (inicial.dias.length > 0 || promoVigente(inicial))))
  const [nombre, setNombre] = useState(inicial.nombre)
  const [cantidad, setCantidad] = useState(String(inicial.cantidad))
  const [precio, setPrecio] = useState(String(inicial.precio))
  const [tipos, setTipos] = useState<Tipo[]>(inicial.tipos)
  // Combo mixto (ej. 1 cremoso + 1 normal): cuántos de cada tipo. Sin esto el cliente mezcla como quiera.
  const [fijo, setFijo] = useState(inicial.partes.length > 0)
  const [partes, setPartes] = useState<Partial<Record<Tipo, string>>>(
    () => Object.fromEntries(inicial.tipos.map((t, i) => [t, String(inicial.partes[i] ?? 1)])))
  const [duracion, setDuracion] = useState<Duracion>(inicial.dias.length ? 'dias' : inicial.soloHoy ? 'hoy' : 'siempre')
  const [dias, setDias] = useState<number[]>(inicial.dias.length ? inicial.dias : [3])
  const [quitando, setQuitando] = useState(false)

  const mixta = fijo && tipos.length > 1
  const cuantosDe = tipos.map(t => Number(partes[t] ?? '1'))
  const n = mixta ? cuantosDe.reduce((a, x) => a + x, 0) : Number(cantidad)
  const valor = Number(precio)
  const valido = Number.isInteger(n) && n >= 2 && n <= 10 && valor > 0 && tipos.length > 0 && (duracion !== 'dias' || dias.length > 0)
    && (!mixta || cuantosDe.every(x => Number.isInteger(x) && x >= 1))

  const alternar = (t: Tipo) => setTipos(ts => (ts.includes(t) ? ts.filter(x => x !== t) : [...ts, t]))
  const alternarDia = (d: number) => setDias(ds => (ds.includes(d) ? ds.filter(x => x !== d) : [...ds, d]))

  const armar = (): Promo => ({
    activa, cantidad: n, precio: Math.round(valor), tipos, nombre: nombre.trim().slice(0, MAX_NOMBRE_PROMO),
    partes: mixta ? cuantosDe : [],
    // Si ya estaba corriendo hoy conserva su día; si la prendes ahora, empieza hoy
    dia: activa && promoVigente(inicial) ? inicial.dia : diaBogota(),
    soloHoy: duracion === 'hoy',
    dias: duracion === 'dias' ? [...dias].sort((a, b) => a - b) : [],
  })

  return (
    <form onSubmit={e => {
      e.preventDefault()
      if (valido) onGuardar(armar())
    }}>
      <h2>{nueva ? 'Nueva promo' : 'Promo'}</h2>

      <div className="campo">
        <label>Estado</label>
        <div className="chips izq">
          <button type="button" className={activa ? 'on' : ''} onClick={() => setActiva(true)}>Prendida</button>
          <button type="button" className={!activa ? 'on' : ''} onClick={() => setActiva(false)}>Apagada</button>
        </div>
      </div>

      <div className="dos">
        <div className="campo">
          <label htmlFor="promo-cantidad">Cuántos lleva</label>
          {mixta
            ? <b style={{ display: 'block', padding: '12px 0' }}>{n}</b>
            : <CampoNumero id="promo-cantidad" max={2} value={cantidad} onCambio={setCantidad} />}
        </div>
        <div className="campo">
          <label htmlFor="promo-precio">Precio del combo</label>
          <CampoNumero id="promo-precio" miles value={precio} onCambio={setPrecio} />
        </div>
      </div>

      <div className="campo">
        <label htmlFor="promo-nombre">Cómo se llama (opcional)</label>
        <input id="promo-nombre" maxLength={MAX_NOMBRE_PROMO} value={nombre} onChange={e => setNombre(e.target.value)} placeholder={mixta ? 'Ej: 1 cremoso + 1 refrescante' : 'Ej: refrescantes'} />
        <small>{valido ? 'En Vender sale: ' + nombrePromo({ cantidad: n, precio: valor, nombre: nombre.trim(), partes: mixta ? cuantosDe : [], tipos }, pesos) : pal('Revisa los datos (de 2 a 10 granizados)')}</small>
      </div>

      {/* Sin tamaños (crochet, tienda…) la promo vale para todos los productos y no se pregunta */}
      <div className="campo" hidden={opciones.length < 2 && tipos.length < 2}>
        <label>A cuáles aplica</label>
        <div className="chips izq">
          {opciones.map(t => (
            <button type="button" key={t} className={tipos.includes(t) ? 'on' : ''} onClick={() => alternar(t)}>
              {etiquetaTipo(perfil, t)}
            </button>
          ))}
        </div>
        {tipos.length > 1 && (
          <>
            <div className="chips izq" style={{ marginTop: 10 }}>
              <button type="button" className={!fijo ? 'on' : ''} onClick={() => setFijo(false)}>Como quieran</button>
              <button type="button" className={fijo ? 'on' : ''} onClick={() => setFijo(true)}>Cuántos de cada uno</button>
            </div>
            {fijo && (
              <div className="dos" style={{ marginTop: 10 }}>
                {tipos.map(t => (
                  <div className="campo" key={t}>
                    <label htmlFor={'promo-partes-' + t}>{etiquetaTipo(perfil, t)}</label>
                    <CampoNumero id={'promo-partes-' + t} max={2} value={partes[t] ?? '1'} onCambio={v => setPartes(ps => ({ ...ps, [t]: v }))} />
                  </div>
                ))}
              </div>
            )}
            <small>{fijo ? 'El combo lleva justo esos de cada tipo (ej. 1 cremoso + 1 normal).' : 'El cliente mezcla los tipos como quiera.'}</small>
          </>
        )}
      </div>

      {valido && <Calculo r={rentabilidad(armar(), productos, tarifas, costoEmpaque)} cantidad={n} />}

      <div className="campo">
        <label>Cuándo corre</label>
        <div className="chips izq">
          <button type="button" className={duracion === 'dias' ? 'on' : ''} onClick={() => setDuracion('dias')}>Ciertos días</button>
          <button type="button" className={duracion === 'hoy' ? 'on' : ''} onClick={() => setDuracion('hoy')}>Solo hoy</button>
          <button type="button" className={duracion === 'siempre' ? 'on' : ''} onClick={() => setDuracion('siempre')}>Todos los días</button>
        </div>
        {duracion === 'dias' && (
          <>
            <div className="chips dias-promo" style={{ justifyContent: 'flex-start', margin: '10px 0 0' }}>
              {LETRAS_DIAS.map((letra, i) => (
                <button type="button" key={letra + i} className={dias.includes(i + 1) ? 'on' : ''} onClick={() => alternarDia(i + 1)}
                  aria-label={textoDias([i + 1])} aria-pressed={dias.includes(i + 1)}>
                  {letra}
                </button>
              ))}
            </div>
            <small>{dias.length ? 'Se prende sola ' + (dias.length === 1 ? 'todos los ' : 'los ') + textoDias(dias) + (dias.length === 1 ? '' : ' de cada semana') + '.' : 'Escoge al menos un día.'}</small>
          </>
        )}
      </div>

      <button className="big primario" type="submit" disabled={!valido}>Guardar</button>
      {onQuitar && (quitando
        ? <button className="big peligro" type="button" onClick={onQuitar}>Sí, quitar esta promo</button>
        : <button className="big ghost" type="button" onClick={() => setQuitando(true)}>Quitar esta promo</button>)}
    </form>
  )
}

/** Las cuentas de un combo: lo que cobras, lo que te cuesta, lo del trabajador y lo que te queda, con un veredicto claro. */
function Calculo({ r, cantidad }: { r: Rentabilidad; cantidad: number }) {
  const pal = usePalabras()
  if (!r.aplica.length) {
    return (
      <div className="rentable mal">
        <b>Con los precios de Inventario no hace descuento</b>
        <p>{cantidad} sueltos cuestan lo mismo o menos que el combo, así que Vender no la aplica con esos precios. En una salida a la calle sí corre si allá el precio es más alto; si la quieres siempre, bájale el precio al combo o sube el de {pal('los sabores')}.</p>
      </div>
    )
  }
  const sinCosto = r.sinCosto.length > 0
  return (
    <div className={'rentable ' + (r.veredicto === 'pierde' ? 'mal' : r.veredicto === 'justo' ? 'justo' : r.veredicto === 'bien' ? 'bien' : '')}>
      <b>
        {r.veredicto === 'bien' && '✓ Te sale rentable'}
        {r.veredicto === 'justo' && '⚠️ Te deja muy poquito'}
        {r.veredicto === 'pierde' && '✕ Con esta promo pierdes plata'}
        {r.veredicto === 'sin-datos' && 'Falta el costo de algunos productos'}
      </b>
      {r.producto > 0 && (
        <>
          <div className="row"><span>Cobras por combo</span><b>{pesos(r.cobras)}</b></div>
          <div className="row"><span>Te cuesta el producto</span><b>−{pesos(r.producto)}</b></div>
          <div className="row"><span>Le pagas al trabajador</span><b>{r.trabajador > 0 ? '−' + pesos(r.trabajador) : r.hayTarifas ? '$0' : 'su %'}</b></div>
          <div className="row"><span><b>Te queda si lo vende él</b></span><b>{pesos(r.quedaConTrabajador)} ({r.pct}%)</b></div>
          <div className="row"><span>Te queda si lo vendes tú</span><b>{pesos(r.quedaTu)}</b></div>
          <p className="mut">
            Sueltos, esos {cantidad} te dejarían {pesos(r.sueltos)} con trabajador.
            {r.veredicto !== 'bien' && r.sugerido > r.cobras && <> Para que te quede al menos el 20 %, cóbralo a <b>{pesos(r.sugerido)}</b> o baja lo que le pagas en promo.</>}
            {!r.hayTarifas && ' Le pagas a tu equipo un porcentaje: eso no está restado acá.'}
          </p>
        </>
      )}
      {sinCosto && <p className="mut">Ponle el costo a {r.sinCosto.map(p => p.nombre).join(', ')} en {pal('Sabores y precios')} para que la cuenta salga completa.</p>}
      {r.sinDescuento.length > 0 && (
        <p className="mut">Ojo: a {r.sinDescuento.map(p => p.nombre + ' (' + pesos(p.precio) + ')').join(', ')} no le aplica, porque {cantidad} sueltos no cuestan más que el combo.</p>
      )}
      <p className="mut">La cuenta se hace con los que más te cuestan, para no llevarte sorpresas.</p>
    </div>
  )
}
