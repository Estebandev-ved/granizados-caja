import { useEffect, useMemo, useRef, useState } from 'react'
import { api, sesion } from '../api'
import {
  GUIA_COSTO, costoMateriales, costoPorUso, leerRecordado, sacarCuentas, valorHora, type DatosNegocio, type Material, type Recordado,
} from '../costos'
import { aEntero, pesos } from '../formato'
import { deCaja, deServicios, palabraItem, usePerfil } from '../perfil'
import type { Producto } from '../tipos'
import { CampoNumero } from './CampoNumero'
import { Personaje } from './Personaje'
import { Icono } from './Icono'

type Paso = 'sabes' | 'directo' | 'leccion' | 'cual' | 'materiales' | 'tiempo' | 'gastos' | 'resultado'
/** El camino de la calculadora, para los puntos de arriba y el botón «Atrás». */
const CAMINO: Paso[] = ['leccion', 'cual', 'materiales', 'tiempo', 'gastos', 'resultado']

interface Props {
  /** Abrirla ya en un producto (desde su formulario). */
  productoId?: number
  avisar: (m: string) => void
  /** Se guardó un costo: hay que volver a traer los productos. */
  onGuardado: () => void
  onCerrar: () => void
}

interface Fila { nombre: string; precio: string; rinde: string }

const aFila = (m: Material): Fila => ({ nombre: m.nombre, precio: m.precio ? String(m.precio) : '', rinde: m.rinde ? String(m.rinde) : '' })
const aMaterial = (f: Fila): Material => ({ nombre: f.nombre, precio: aEntero(f.precio), rinde: aEntero(f.rinde) })
const datos = (p: Producto) => ({
  sabor: p.sabor, tipo: p.tipo, precio: p.precio, costo: p.costo, stockMinimo: p.stockMinimo, activo: p.activo,
  categoria: p.categoria ?? '', sinInventario: p.sinInventario,
})

/**
 * «Sacar mis costos»: una encuesta corta que primero pregunta si sabe sacarlos y, si no, se lo enseña con sus propios
 * productos: materiales, tiempo, gastos del mes y a qué precio le conviene vender.
 */
export function Costos({ productoId, avisar, onGuardado, onCerrar }: Props) {
  const perfil = usePerfil()
  const cosa = palabraItem(perfil)
  const cosas = palabraItem(perfil, true)
  const servicios = deServicios(perfil)
  const guia = GUIA_COSTO[perfil.rubro]
  const conComision = perfil.equipo && !deCaja(perfil)
  const clave = 'gz_costos:' + sesion.negocioId

  const [guardado] = useState(() => { try { return leerRecordado(localStorage.getItem(clave)) } catch { return leerRecordado(null) } })
  // Lo que se va recordando mientras escribe: no pinta nada, por eso va en una referencia
  const recordado = useRef<Recordado>(guardado)
  const [productos, setProductos] = useState<Producto[] | null>(null)
  const [error, setError] = useState(false)
  const [paso, setPaso] = useState<Paso>(productoId ? 'materiales' : 'sabes')
  const [elegido, setElegido] = useState<number | null>(productoId ?? null)
  const [filas, setFilas] = useState<Fila[]>(() => (productoId ? guardado.productos[productoId]?.materiales ?? [] : []).map(aFila))
  const [minutos, setMinutos] = useState(() => String((productoId && guardado.productos[productoId]?.minutos) || ''))
  const [negocio, setNegocio] = useState<DatosNegocio>(guardado.negocio)
  const [otraPersona, setOtraPersona] = useState(false)
  const [pct, setPct] = useState('')
  const [cambiarPrecio, setCambiarPrecio] = useState(false)
  const [directos, setDirectos] = useState<Record<number, string>>({})
  const [guardando, setGuardando] = useState(false)

  const cargar = () => api.productos().then(
    ps => { setProductos(ps.filter(p => p.activo)); setError(false) },
    () => setError(true))
  useEffect(() => { void cargar() }, [])

  // Cada paso empieza arriba
  const raiz = useRef<HTMLDivElement>(null)
  useEffect(() => { if (raiz.current) raiz.current.scrollTop = 0 }, [paso])

  const producto = productos?.find(p => p.id === elegido) ?? null
  const materiales = useMemo(() => costoMateriales(filas.map(aMaterial)), [filas])
  const porcentaje = conComision && otraPersona ? Math.min(100, aEntero(pct)) : 0
  const cuentas = sacarCuentas(materiales, aEntero(minutos), producto?.precio ?? 0, negocio, porcentaje)

  // Se va recordando en este celular lo que escribe, para que la próxima vez no empiece de cero
  useEffect(() => {
    const productos = { ...recordado.current.productos }
    if (elegido !== null && filas.length) productos[elegido] = { materiales: filas.map(aMaterial), minutos: aEntero(minutos) }
    recordado.current = { negocio, productos }
    try { localStorage.setItem(clave, JSON.stringify(recordado.current)) } catch { /* sin storage: no se recuerda */ }
  }, [clave, elegido, filas, minutos, negocio])

  const escoger = (p: Producto) => {
    const antes = recordado.current.productos[p.id]
    setElegido(p.id)
    setFilas((antes?.materiales ?? []).map(aFila))
    setMinutos(antes?.minutos ? String(antes.minutos) : '')
    setCambiarPrecio(false)
    setPaso('materiales')
  }

  const agregar = (nombre: string) => setFilas(f => [...f, { nombre, precio: '', rinde: '' }])
  const cambiar = (i: number, d: Partial<Fila>) => setFilas(f => f.map((x, j) => (j === i ? { ...x, ...d } : x)))
  const campo = (k: keyof DatosNegocio) => ({
    value: negocio[k] ? String(negocio[k]) : '',
    onCambio: (v: string) => setNegocio(n => ({ ...n, [k]: aEntero(v) })),
  })

  const guardar = async () => {
    if (!producto || guardando) return
    setGuardando(true)
    try {
      const precio = cambiarPrecio && cuentas.sugerido && cuentas.sugerido > producto.precio ? cuentas.sugerido : producto.precio
      await api.editarProducto(producto.id, { ...datos(producto), costo: materiales, precio })
      avisar(`✓ Costo de ${producto.nombre} guardado`)
      onGuardado()
      await cargar()
      setCambiarPrecio(false)
      setPaso('cual')
    } catch (e) {
      avisar('@alerta ' + (e instanceof Error ? e.message : 'No se pudo guardar'))
    } finally {
      setGuardando(false)
    }
  }

  const guardarDirectos = async () => {
    if (!productos || guardando) return
    setGuardando(true)
    try {
      for (const p of productos) {
        const v = directos[p.id]
        if (v !== undefined && aEntero(v) !== p.costo) await api.editarProducto(p.id, { ...datos(p), costo: aEntero(v) })
      }
      avisar('✓ Costos guardados')
      onGuardado()
      onCerrar()
    } catch (e) {
      avisar('@alerta ' + (e instanceof Error ? e.message : 'No se pudo guardar'))
      setGuardando(false)
    }
  }

  const atras = () => {
    if (paso === 'directo' || paso === 'leccion') return setPaso('sabes')
    setPaso(CAMINO[Math.max(0, CAMINO.indexOf(paso) - 1)])
  }
  const indice = CAMINO.indexOf(paso)

  const siguiente: { texto: string; ir: () => void; apagado?: boolean } | null =
    paso === 'leccion' ? { texto: 'Hagámoslo con los míos', ir: () => setPaso('cual') }
    : paso === 'materiales' ? { texto: 'Siguiente', ir: () => setPaso('tiempo'), apagado: materiales <= 0 }
    : paso === 'tiempo' ? { texto: 'Siguiente', ir: () => setPaso('gastos'), apagado: otraPersona && porcentaje <= 0 }
    : paso === 'gastos' ? { texto: 'Ver mi resultado', ir: () => setPaso('resultado') }
    : paso === 'directo' ? { texto: guardando ? 'Guardando…' : 'Guardar mis costos', ir: () => void guardarDirectos(), apagado: guardando }
    : paso === 'resultado' ? { texto: guardando ? 'Guardando…' : 'Guardar costo de ' + pesos(materiales), ir: () => void guardar(), apagado: guardando }
    : null

  return (
    <div className="bienvenida costos" ref={raiz} role="dialog" aria-modal="true" aria-label="Sacar mis costos">
      <div className="bienvenida-tope">
        <div className="bienvenida-puntos" aria-hidden="true">
          {indice >= 0 && CAMINO.map((p, i) => <i key={p} className={i <= indice ? 'on' : ''} />)}
        </div>
        <button className="link" onClick={onCerrar}>{paso === 'sabes' ? 'Ahora no' : 'Cerrar'}</button>
      </div>

      <div className="bienvenida-cuerpo" key={paso}>
        {paso === 'sabes' && <>
          <Personaje nombre="nova" />
          <h1>¿Sabes cuánto te cuesta cada {cosa}?</h1>
          <p>Saberlo es lo que te dice si de verdad estás ganando y a qué precio vender.</p>
          <div className="opciones">
            <button className="opcion" onClick={() => setPaso('leccion')}><b>No, enséñame</b><small>Te lo explico en dos minutos con tus {cosas}</small></button>
            <button className="opcion" onClick={() => setPaso('leccion')}><b>Más o menos</b><small>Revisemos juntos que no se te quede nada por fuera</small></button>
            <button className="opcion" onClick={() => setPaso('directo')}><b>Sí, ya los sé</b><small>Solo quiero anotarlos</small></button>
          </div>
        </>}

        {paso === 'directo' && <>
          <h1>Anota tus costos</h1>
          <p>En cada uno pon lo que se te va en materiales{servicios ? '' : ' o lo que pagas por él'}. El arriendo y la luz van aparte, como gastos.</p>
          {productos?.map(p => (
            <div className="campo" key={p.id}>
              <label htmlFor={'costo-' + p.id}>{p.nombre} · lo vendes a {pesos(p.precio)}</label>
              <CampoNumero id={'costo-' + p.id} miles max={7} placeholder="0"
                value={directos[p.id] ?? (p.costo ? String(p.costo) : '')} onCambio={v => setDirectos(d => ({ ...d, [p.id]: v }))} />
            </div>
          ))}
        </>}

        {paso === 'leccion' && <>
          <Personaje nombre="lucia" />
          <h1>Un precio bien puesto paga tres cosas</h1>
          <div className="costo-conceptos">
            <div><b>1. Materiales</b><p>Lo que se gasta cada vez que vendes uno. {guia.ejemplo}</p></div>
            <div><b>2. Tu trabajo</b><p>Tu tiempo vale: si quieres ganar $1.600.000 al mes trabajando 40 horas a la semana, cada hora tuya vale unos $9.200.</p></div>
            <div><b>3. Gastos del mes</b><p>Arriendo, luz, internet… Se pagan aunque no vendas, así que se reparten entre todo lo que vendes en el mes.</p></div>
          </div>
          <p>Lo que sobre de ahí es la ganancia del negocio.</p>
        </>}

        {paso === 'cual' && <>
          <h1>¿Con cuál empezamos?</h1>
          {!productos && <p>{error ? 'Necesito señal para traer tus ' + cosas + '.' : 'Cargando…'}</p>}
          {error && <button className="big ghost" onClick={() => void cargar()}>Reintentar</button>}
          {productos && !productos.length && <p>Primero agrega tus {cosas} en Ajustes → precios.</p>}
          <div className="opciones">
            {productos?.map(p => (
              <button key={p.id} className="opcion fila" onClick={() => escoger(p)}>
                <span><b>{p.nombre}</b><small>{p.costo > 0 ? 'Materiales ' + pesos(p.costo) : 'Sin costo todavía'}</small></span>
                <span className="opcion-precio">{p.costo > 0 ? '✓ ' : ''}{pesos(p.precio)}</span>
              </button>
            ))}
          </div>
        </>}

        {paso === 'materiales' && <>
          <h1>¿Qué se gasta en {producto?.nombre ?? 'este ' + cosa}?</h1>
          <p>Por cada material: cuánto te costó completo y para cuántas veces te alcanza.</p>
          {filas.map((f, i) => (
            <div className="costo-material" key={i}>
              <div className="costo-material-tope">
                <input aria-label="Material" maxLength={30} placeholder="Material" value={f.nombre} onChange={e => cambiar(i, { nombre: e.target.value })} />
                <button type="button" aria-label={'Quitar ' + (f.nombre || 'material')} onClick={() => setFilas(x => x.filter((_, j) => j !== i))}><Icono nombre="cerrar" tam={14} /></button>
              </div>
              <div className="dos">
                <div className="campo"><label htmlFor={'mp-' + i}>Te costó</label><CampoNumero id={'mp-' + i} miles max={7} placeholder="$" value={f.precio} onCambio={v => cambiar(i, { precio: v })} /></div>
                <div className="campo"><label htmlFor={'mr-' + i}>Alcanza para</label><CampoNumero id={'mr-' + i} max={5} placeholder="veces" value={f.rinde} onCambio={v => cambiar(i, { rinde: v })} /></div>
              </div>
              {costoPorUso(aMaterial(f)) > 0 && <p className="costo-uso">= {pesos(Math.round(costoPorUso(aMaterial(f))))} cada vez</p>}
            </div>
          ))}
          <div className="chips">
            {guia.materiales.filter(m => !filas.some(f => f.nombre === m)).map(m => <button key={m} type="button" onClick={() => agregar(m)}>＋ {m}</button>)}
            <button type="button" onClick={() => agregar('')}>＋ Otro</button>
          </div>
          <p className="costo-total">En materiales se te va <b>{pesos(materiales)}</b></p>
        </>}

        {paso === 'tiempo' && <>
          <h1>¿Y el tiempo?</h1>
          {conComision && (
            <div className="opciones cuadricula">
              <button className={'opcion' + (!otraPersona ? ' on' : '')} onClick={() => setOtraPersona(false)}><b>Lo hago yo</b></button>
              <button className={'opcion' + (otraPersona ? ' on' : '')} onClick={() => setOtraPersona(true)}><b>Alguien de mi equipo</b><small>Le pago un porcentaje</small></button>
            </div>
          )}
          {otraPersona && (
            <div className="campo"><label htmlFor="pct">¿Qué porcentaje del precio le pagas?</label><CampoNumero id="pct" max={3} placeholder="Ej: 40" value={pct} onCambio={setPct} /></div>
          )}
          <div className="campo"><label htmlFor="minutos">Minutos que toma hacer uno</label>
            <CampoNumero id="minutos" max={3} placeholder={servicios ? 'Ej: 60' : 'Si lo compras hecho, déjalo vacío'} value={minutos} onCambio={setMinutos} /></div>
          {!otraPersona && <>
            <div className="campo"><label htmlFor="ganar">¿Cuánto quieres ganar al mes por tu trabajo?</label><CampoNumero id="ganar" miles max={9} placeholder="$" {...campo('ganarMes')} /></div>
            <div className="campo"><label htmlFor="horas">¿Cuántas horas trabajas a la semana?</label><CampoNumero id="horas" max={3} placeholder="Ej: 40" {...campo('horasSemana')} /></div>
            {valorHora(negocio) > 0 && <p className="costo-total">Cada hora tuya vale <b>{pesos(valorHora(negocio))}</b></p>}
          </>}
        </>}

        {paso === 'gastos' && <>
          <h1>Gastos de un mes</h1>
          <p>Lo que pagas vendas o no vendas. Si algo no lo pagas, déjalo vacío.</p>
          <div className="campo"><label htmlFor="arriendo">Arriendo</label><CampoNumero id="arriendo" miles max={9} placeholder="$" {...campo('arriendo')} /></div>
          <div className="campo"><label htmlFor="luz">Luz, agua, internet y celular</label><CampoNumero id="luz" miles max={9} placeholder="$" {...campo('servicios')} /></div>
          <div className="campo"><label htmlFor="otros">Otros (aseo, publicidad, transporte…)</label><CampoNumero id="otros" miles max={9} placeholder="$" {...campo('otros')} /></div>
          <div className="campo"><label htmlFor="ventas">¿Cuántos {cosas} vendes al mes, entre todos?</label><CampoNumero id="ventas" max={6} placeholder="Más o menos, ej: 100" {...campo('ventasMes')} /></div>
        </>}

        {paso === 'resultado' && producto && <>
          <h1>{producto.nombre}</h1>
          <div className={'costo-veredicto ' + cuentas.veredicto}>
            {cuentas.veredicto === 'pierde' ? 'Ojo: a ' + pesos(producto.precio) + ' estás perdiendo plata'
              : cuentas.veredicto === 'poco' ? 'Ganas, pero muy poquito para lo que vale tu trabajo'
              : 'Vas bien: a ' + pesos(producto.precio) + ' te rinde'}
          </div>
          <div className="costo-cuenta">
            <div><span>Materiales</span><b>{pesos(cuentas.materiales)}</b></div>
            {porcentaje > 0
              ? <div><span>Le pagas a quien lo hace ({porcentaje} %)</span><b>{pesos(cuentas.comision)}</b></div>
              : <div><span>Tu tiempo</span><b>{pesos(cuentas.tiempo)}</b></div>}
            <div><span>Parte de los gastos del mes</span><b>{pesos(cuentas.fijos)}</b></div>
            <div className="fuerte"><span>{porcentaje > 0 ? 'Te queda de ganancia' : 'Te queda para ti'}</span><b>{pesos(cuentas.queda)}</b></div>
            {cuentas.porHora > 0 && <div><span>Es como ganar por hora</span><b>{pesos(cuentas.porHora)}</b></div>}
          </div>
          {cuentas.sugerido !== null
            ? <p className="costo-total">Para que te rinda, no lo vendas por menos de <b>{pesos(cuentas.sugerido)}</b>{producto.precio >= cuentas.sugerido ? '. Tu precio está bien.' : ''}</p>
            : <p className="aviso">Con ese porcentaje no hay precio que alcance: revísalo.</p>}
          {/* Solo se ofrece subirlo: si ya cobra más que el mínimo, no hay por qué bajarlo */}
          {cuentas.sugerido !== null && cuentas.sugerido > producto.precio && (
            <label className="check-fila">
              <input type="checkbox" checked={cambiarPrecio} onChange={e => setCambiarPrecio(e.target.checked)} />
              <span>Subir también el precio de {pesos(producto.precio)} a {pesos(cuentas.sugerido)}</span>
            </label>
          )}
          <p className="costo-nota">
            Se guarda como costo solo lo de materiales. El arriendo y la luz anótalos como gastos cuando los pagues, y
            cuando compres materiales escoge <b>«Compra de materiales»</b>: así nada se descuenta dos veces.
          </p>
          <button className="link" onClick={() => setPaso('cual')}>Calcular otro sin guardar</button>
        </>}
      </div>

      <div className="bienvenida-pie">
        {paso !== 'sabes' && paso !== 'cual' && <button className="big ghost" onClick={atras}>Atrás</button>}
        {siguiente && <button className="big primario" disabled={siguiente.apagado} onClick={siguiente.ir}>{siguiente.texto}</button>}
      </div>
    </div>
  )
}
