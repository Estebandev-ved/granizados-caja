import { useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../api'
import { armarCarga, guardarCarga, leerCarga, quedaDeCarga } from '../carga'
import { cargoConsumo, diaBogota } from '../estadoLocal'
import { CargaDelDia } from '../componentes/CargaDelDia'
import { Sheet } from '../componentes/Sheet'
import { TarjetaProducto } from '../componentes/TarjetaProducto'
import { CampoNumero } from '../componentes/CampoNumero'
import { aEntero, pesos, vibrar } from '../formato'
import { ChuloVenta } from '../componentes/ChuloVenta'
import { BotonFoto } from '../componentes/FotoComprobante'
import { agrupar, usaCategorias } from '../categorias'
import { conPalabra, deCaja, deServicios, usaMesas, usePerfil } from '../perfil'
import { guardarCuentas, leerCuentas, sinCuenta, sumarACuenta, type Cuentas } from '../mesas'
import { MesasFila, MOSTRADOR } from '../componentes/MesasFila'
import { aplicaPromo, cobrarLineas, daDescuento, nombrePromo, promosUsadas, totalConPromos, type LineaCobrada, type Promo } from '../promo'
import type { Metodo, PorSabor, Producto, TarifasDia } from '../tipos'
import { Vueltas } from '../componentes/Vueltas'
import { BilleteCOP, LogoMedio, LogoNequi } from '../componentes/LogosPago'
import { SelectorMedios } from '../componentes/SelectorMedios'
import { Icono } from '../componentes/Icono'

interface Props {
  productos: Producto[]
  /** Lo vendido hoy por sabor: sirve para saber cuánto te queda de lo que llevas. */
  porSabor: PorSabor[]
  /** Un trabajador no arma su carga (se la da el dueño), no fía y lo que ve como stock es lo que le queda. */
  trabajador?: boolean
  /** Las promociones que corren hoy (vienen del servidor, iguales para todos). */
  promos: Promo[]
  /** Solo un trabajador: lo que gana por granizado, para decirle cuánto gana con cada venta. */
  tarifas?: TarifasDia | null
  /** Solo un trabajador: cuántos puede tomarse gratis al día y cuántos lleva hoy. Con esto sale «Me lo tomo yo». */
  consumo?: { gratis: number; consumidos: number } | null
  /**
   * Una línea por sabor. `total` solo viene cuando hubo promo (lo realmente cobrado en esa línea).
   * `foto`: el comprobante de Nequi que se tomó al cobrar.
   */
  onVender: (lineas: Linea[], metodo: Metodo, fiado?: { cliente: string; telefono: string }, foto?: File, medio?: string, mesa?: string) => void
  /** Solo el dueño: guarda la lista de otros medios de pago del negocio. */
  onGuardarMedios?: (medios: string[]) => Promise<void>
}

type Linea = LineaCobrada

const CLAVE_RAPIDO = 'gz_rapido'
const SIN_CUENTA: Record<number, number> = {}


/** 'todos' o la clave de un grupo (una categoría del dueño o, sin categorías, un tipo). */
type Filtro = string

export function Vender({ productos, porSabor, trabajador = false, promos: todas, consumo = null, tarifas = null, onVender, onGuardarMedios }: Props) {
  const perfil = usePerfil()
  // Un cajero no saca carga: vende del inventario del local
  const cajero = trabajador && deCaja(perfil)
  const [ok, setOk] = useState(0)
  const [elegido, setElegido] = useState<Producto | null>(null)
  const [filtro, setFiltro] = useState<Filtro>('todos')
  // La promo se configura en Ajustes y viene del servidor; aquí solo se aplica
  // Solo las que hacen descuento con estos precios (en la calle pueden servir unas y en la universidad otras)
  const promos = todas.filter(pr => daDescuento(pr, productos))
  const enPromo = (p: Producto) => promos.some(pr => aplicaPromo(pr, p))
  const [verPromos, setVerPromos] = useState(false)
  // Lo que llevo hoy: cuántos de cada sabor saqué a vender
  const [cargaGuardada, setCarga] = useState(() => (trabajador ? null : leerCarga()))
  // La carga de ayer no vale hoy: si la app queda abierta pasada la medianoche, no puede seguir contando
  const carga = cargaGuardada?.dia === diaBogota() ? cargaGuardada : null
  const [armando, setArmando] = useState(false)
  // Varios a la vez: cuando llega mucha gente, cada toque en un sabor suma uno y al final se cobra todo junto
  const [rapido, setRapido] = useState(() => { try { return localStorage.getItem(CLAVE_RAPIDO) === '1' } catch { return false } })
  const [bandejaLocal, setBandejaLocal] = useState<Record<number, number>>({})
  // Negocios con mesas: cada mesa tiene su cuenta abierta (se guarda en el celular) y todo se vende por la bandeja
  const conMesas = usaMesas(perfil)
  const [cuentas, setCuentas] = useState<Cuentas>(() => (conMesas ? leerCuentas() : {}))
  const [mesa, setMesa] = useState(MOSTRADOR)
  const enRapido = rapido || conMesas
  const bandeja = conMesas ? cuentas[mesa] ?? SIN_CUENTA : bandejaLocal
  const cambiarCuentas = (cambio: (c: Cuentas) => Cuentas) => setCuentas(c => {
    const nuevas = cambio(c)
    guardarCuentas(nuevas)
    return nuevas
  })
  const vaciar = () => (conMesas ? cambiarCuentas(c => sinCuenta(c, mesa)) : setBandejaLocal({}))
  const cambiarRapido = () => {
    const nuevo = !rapido
    setRapido(nuevo)
    setBandejaLocal({})
    try { localStorage.setItem(CLAVE_RAPIDO, nuevo ? '1' : '0') } catch { /* modo privado */ }
  }
  const sumar = (p: Producto, n: number) => {
    vibrar()
    if (conMesas) {
      cambiarCuentas(c => sumarACuenta(c, mesa, p.id, n))
      return
    }
    setBandejaLocal(b => {
      const c = Math.max(0, Math.min(99, (b[p.id] ?? 0) + n))
      const nueva = { ...b }
      if (c) nueva[p.id] = c
      else delete nueva[p.id]
      return nueva
    })
  }

  const grupos = useMemo(() => agrupar(productos, perfil, usaCategorias(productos)), [productos, perfil])
  // Si el grupo escogido ya no existe (se quitó la categoría), se vuelve a mostrar todo
  const delFiltro = filtro === 'todos' ? null : grupos.find(g => g.clave === filtro) ?? null

  /** Lo que te queda de la carga: undefined = no hay carga hoy, null = ese sabor no lo llevas. */
  const queda = (p: Producto) => (carga && !p.sinInventario ? quedaDeCarga(carga, p, porSabor) : undefined)
  // Lo que se cuenta: lo que se prepara al momento no se carga ni se agota
  const contados = productos.filter(p => !p.sinInventario)

  // Con carga armada, "agotado" es lo que ya no te queda en la mano (o no llevas); si no, el inventario de la casa
  const agotado = (p: Producto) => {
    if (p.sinInventario) return false
    const q = queda(p)
    return q === undefined ? p.stock <= 0 : q === null || q <= 0
  }

  // Los agotados al final; el resto en el orden de Ajustes
  const orden = [...(delFiltro ? delFiltro.items : productos)]
    .sort((a, b) => Number(agotado(a)) - Number(agotado(b)))

  const resumen = useMemo(() => {
    if (!carga) return null
    let llevo = 0, resta = 0
    for (const p of productos) {
      const q = quedaDeCarga(carga, p, porSabor)
      if (q === null) continue
      llevo += carga.items[p.id].llevo
      resta += q
    }
    return { llevo, resta }
  }, [carga, productos, porSabor])

  const guardar = (llevo: Record<number, number>) => {
    guardarCarga(armarCarga(carga, llevo, productos, porSabor))
    setCarga(leerCarga())
    setArmando(false)
  }
  const limpiar = () => {
    guardarCarga(null)
    setCarga(null)
    setArmando(false)
  }

  // Una promo de productos escogidos dice en cuáles, para que no haya que adivinar
  const enCuales = (pr: Promo) => {
    const nombres = productos.filter(p => pr.productos?.includes(p.id)).map(p => p.nombre)
    return !nombres.length ? '' : ' en ' + (nombres.length > 3 ? nombres.slice(0, 2).join(', ') + ' y ' + (nombres.length - 2) + ' más' : nombres.join(', '))
  }

  return (
    <section>
      {promos.length > 0 && (
        <div className="promo-aviso">
          {/* Con muchas promos va en una línea y se abre al tocarla: los sabores no pueden bajar */}
          {promos.length > 2 && !verPromos
            ? <button type="button" className="link" onClick={() => setVerPromos(true)}><b><Icono nombre="fuego" /> {promos.length} promos prendidas</b> · ver cuáles</button>
            : <span onClick={() => setVerPromos(false)}>
                {promos.map((pr, i) => <span key={i}>{i > 0 && ' · '}<b>{nombrePromo(pr, pesos)}</b>{enCuales(pr)}</span>)}
                {' '}· promo{promos.length > 1 ? 's' : ''} prendida{promos.length > 1 ? 's' : ''}
              </span>}
          {tarifas && tarifas.porcentaje === null && tarifas.promo > 0 && <> · en promo ganas {pesos(tarifas.promo)} c/u</>}
          {promos.length > 2 && verPromos && <small style={{ display: 'block', marginTop: 4 }}>{conPalabra(perfil, 'Arma el combo tocando «¿Llevan otro sabor?» o con «Varios a la vez»: la app cobra la combinación más barata.')}</small>}
        </div>
      )}
      {/* «Lo que llevo» es para quien sale a vender: en un local fijo no sale, salvo que ya esté anotado */}
      {!trabajador && contados.length > 0 && (perfil.calle !== false || carga) && (
        <button type="button" className={'carga-boton' + (carga ? ' on' : '')} onClick={() => setArmando(true)}>
          <b>Lo que llevo hoy</b>
          <span>{resumen ? `Te quedan ${resumen.resta} de ${resumen.llevo}` : 'Toca para anotar lo que sacas a vender'}</span>
        </button>
      )}
      {trabajador && !cajero && contados.length > 0 && !contados.some(p => p.stock > 0) && contados.length === productos.length && (
        <p className="aviso" style={{ textAlign: 'center' }}>No tienes nada cargado. Pídele al dueño que te anote lo que sacas a vender.</p>
      )}
      <div className="modo modo-fila">
        <span>{conMesas ? 'Toca la mesa y lo que pidan' : rapido ? 'Un toque por cada uno que vendiste' : deServicios(perfil) ? 'Toca un servicio para cobrar' : 'Toca un producto para vender'}</span>
        {!conMesas && (
          <button type="button" className={'chip-rapido' + (rapido ? ' on' : '')} aria-pressed={rapido} onClick={cambiarRapido}>
            <Icono nombre="rayo" /> Varios a la vez
          </button>
        )}
      </div>
      {conMesas && <MesasFila mesas={perfil.mesas ?? []} cuentas={cuentas} productos={productos} elegida={mesa} onElegir={setMesa} />}
      {grupos.length > 1 && (
        <div className="chips categorias">
          <button className={!delFiltro ? 'on' : ''} onClick={() => setFiltro('todos')}>Todos</button>
          {grupos.map(g => (
            <button key={g.clave} className={delFiltro?.clave === g.clave ? 'on' : ''} onClick={() => setFiltro(g.clave)}>{g.titulo}</button>
          ))}
        </div>
      )}
      <div className="grid">
        {orden.map((p, i) => (
          <TarjetaProducto key={p.id} p={p} indice={i} restante={queda(p)} marcados={enRapido ? bandeja[p.id] ?? 0 : 0}
            onClick={() => (enRapido ? sumar(p, 1) : setElegido(p))} />
        ))}
        {!orden.length && <p className="mut" style={{ gridColumn: '1/-1', textAlign: 'center', padding: '20px 0' }}>Nada por aquí</p>}
      </div>
      {enRapido && (
        <Bandeja key={mesa} productos={productos} bandeja={bandeja} promos={promos} trabajador={trabajador} tarifas={tarifas}
          mesa={conMesas && mesa !== MOSTRADOR ? mesa : undefined}
          onQuitar={p => sumar(p, -1)} onVaciar={vaciar}
          onGuardarMedios={onGuardarMedios}
          onCobrar={(lineas, metodo, medio) => {
            vaciar()
            onVender(lineas, metodo, undefined, undefined, medio, conMesas && mesa !== MOSTRADOR ? mesa : undefined)
            setOk(n => n + 1)
          }} />
      )}
      {ok > 0 && <ChuloVenta key={ok} />}
      <Sheet abierto={armando} onCerrar={() => setArmando(false)}>
        <CargaDelDia productos={contados} actual={carga} onGuardar={guardar} onLimpiar={limpiar} />
      </Sheet>
      <Sheet abierto={!!elegido} onCerrar={() => setElegido(null)}>
        {elegido && (
          <PanelVenta p={elegido} queda={queda(elegido)} trabajador={trabajador} consumo={trabajador ? consumo : null} tarifas={tarifas} promos={enPromo(elegido) ? promos : []}
            otros={enPromo(elegido) ? orden.filter(o => o.id !== elegido.id && enPromo(o) && !agotado(o)) : []}
            onGuardarMedios={onGuardarMedios}
            onPagar={(metodo, lineas, fiado, foto, medio) => {
              setElegido(null)
              onVender(lineas, metodo, fiado, foto, medio)
              setOk(n => n + 1)
            }} />
        )}
      </Sheet>
    </section>
  )
}

function PanelVenta({ p, promos, otros, queda, trabajador, consumo, tarifas, onPagar, onGuardarMedios }: {
  p: Producto
  tarifas: TarifasDia | null
  /** Solo un trabajador: los gratis del día y los que ya se tomó. */
  consumo: { gratis: number; consumidos: number } | null
  /** Las promos que corren y en las que entra este sabor (vacío = no tiene promo). */
  promos: Promo[]
  /** Otros sabores que entran en las promos: el cliente puede mezclar sabores y tipos. */
  otros: Producto[]
  /** Lo que te queda de la carga de hoy (undefined = no hay carga, null = ese sabor no lo llevas). */
  queda?: number | null
  trabajador: boolean
  onPagar: (m: Metodo, lineas: Linea[], fiado?: { cliente: string; telefono: string }, foto?: File, medio?: string) => void
  onGuardarMedios?: (medios: string[]) => Promise<void>
}) {
  const perfil = usePerfil()
  const [fiando, setFiando] = useState(false)
  const [cliente, setCliente] = useState('')
  const [telefono, setTelefono] = useState('')
  // Los que ya han fiado: al escribir su nombre se llena solo el celular (sin señal simplemente no hay sugerencias)
  const [conocidos, setConocidos] = useState<{ cliente: string; telefono: string | null }[]>([])
  useEffect(() => {
    if (fiando) api.fiadosConocidos().then(setConocidos).catch(() => { /* sin señal */ })
  }, [fiando])
  const elegirNombre = (nombre: string) => {
    setCliente(nombre)
    const conocido = conocidos.find(c => c.cliente.trim().toLowerCase() === nombre.trim().toLowerCase())
    if (conocido?.telefono && !telefono) setTelefono(conocido.telefono)
  }
  const [cantidad, setCantidad] = useState(1)
  const [extra, setExtra] = useState<Record<number, number>>({})
  const [mezclando, setMezclando] = useState(false)
  const [mixto, setMixto] = useState(false)
  const [efectivoTxt, setEfectivoTxt] = useState('')
  const pagado = useRef(false) // un doble toque en Nequi no puede registrar dos ventas

  const pagar = (m: Metodo, fiado?: { cliente: string; telefono: string }, enEfectivo?: number, foto?: File, medio?: string) => {
    if (pagado.current) return
    pagado.current = true
    vibrar()
    onPagar(m, cobrarLineas(lineas, m, usar, enEfectivo), fiado, foto, medio)
  }

  // Con carga armada manda lo que llevas en la mano; si no, el inventario de la casa
  // Un cajero mira el inventario del local, como el dueño
  const conCarga = queda !== undefined || (trabajador && !deCaja(perfil)) // al trabajador el servidor ya le manda lo que le queda como stock
  const disponible = conCarga ? (queda ?? p.stock) : p.stock
  const lineas = [{ p, cantidad }, ...otros.filter(o => extra[o.id]).map(o => ({ p: o, cantidad: extra[o.id] }))]
  const unidades = lineas.reduce((a, l) => a + l.cantidad, 0)
  const normal = lineas.reduce((a, l) => a + l.p.precio * l.cantidad, 0)
  // ¿Le cobró la promo? A veces el cliente lleva dos al precio normal: el que vende lo dice con un toque
  const [sinPromo, setSinPromo] = useState(false)
  const conPromo = promos.length ? totalConPromos(promos, lineas) : normal
  const hayPromo = conPromo < normal
  const usar = hayPromo && !sinPromo ? promos : []
  const total = usar.length ? conPromo : normal
  const usadas = usar.length ? promosUsadas(usar, lineas) : []
  const enEfectivo = aEntero(efectivoTxt)
  const mixtoValido = enEfectivo > 0 && enEfectivo < total
  // Si se lo toma él: los gratis del día no se cobran y del siguiente en adelante va al precio de venta
  let yaTomados = consumo?.consumidos ?? 0
  let descuento = 0
  if (consumo) {
    for (const l of lineas) {
      descuento += cargoConsumo(l.p.precio, l.cantidad, consumo.gratis, yaTomados)
      yaTomados += l.cantidad
    }
  }

  return (
    <>
      <h2>{p.nombre}</h2>
      <div className="panel-total">
        {pesos(total)}
        {usadas.length > 0 && <small>promo {usadas.map(u => (u.veces > 1 ? u.veces + ' × ' : '') + nombrePromo(u.promo, pesos)).join(' + ')}</small>}
      </div>
      {tarifas && <p className="ganas-venta">Con esta venta ganas <b>{pesos(ganasCon(tarifas, cobrarLineas(lineas, 'EFECTIVO', usar)))}</b></p>}
      {hayPromo && <InterruptorPromo conPromo={conPromo} normal={normal} sinPromo={sinPromo} onCambio={setSinPromo} />}
      {p.sinInventario ? (unidades > cantidad && <p className="panel-sub">{unidades} unidades</p>) : (
        <p className={'panel-sub' + (disponible - cantidad < 0 ? ' aviso' : '')}>
          {unidades > cantidad ? unidades + ' unidades · ' : ''}{
            disponible <= 0
              ? (conCarga ? 'según tu carga no te quedan' : 'según el inventario no quedan')
              : (conCarga ? 'te quedan ' : 'quedan ') + disponible}
        </p>
      )}
      <div className="qty">
        <button aria-label="Menos" onClick={() => setCantidad(c => Math.max(1, c - 1))}>−</button>
        <span>{cantidad}</span>
        <button aria-label="Más" onClick={() => setCantidad(c => Math.min(99, c + 1))}>+</button>
      </div>

      {otros.length > 0 && (
        <div className="vueltas">
          <button type="button" className="link" onClick={() => setMezclando(m => !m)}>
            {conPalabra(perfil, mezclando ? 'Ocultar otros sabores' : promos.length === 1 ? `¿Otro sabor en la promo ${nombrePromo(promos[0], pesos)}?` : '¿Llevan otro sabor? (arma el combo)')}
          </button>
          {(mezclando || unidades > cantidad) && (
            <div className="list">
              {otros.map(o => (
                <div className="row" key={o.id}>
                  <span>{o.nombre}</span>
                  <span className="mini">
                    <button aria-label={'Menos ' + o.nombre}
                      onClick={() => setExtra(e => ({ ...e, [o.id]: Math.max(0, (e[o.id] ?? 0) - 1) }))}>−</button>
                    <b>{extra[o.id] ?? 0}</b>
                    <button aria-label={'Más ' + o.nombre}
                      onClick={() => setExtra(e => ({ ...e, [o.id]: Math.min(99, (e[o.id] ?? 0) + 1) }))}>+</button>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <Vueltas total={total} />

      {fiando ? (
        <form className="fiado-form" onSubmit={e => {
          e.preventDefault()
          if (cliente.trim()) pagar('FIADO', { cliente: cliente.trim(), telefono: telefono.replace(/\D/g, '') })
        }}>
          <div className="campo">
            <label htmlFor="fiado-nombre">¿Quién se lo lleva fiado?</label>
            <input id="fiado-nombre" autoFocus maxLength={60} value={cliente} list="fiado-conocidos" autoComplete="off"
              onChange={e => elegirNombre(e.target.value)} placeholder="Nombre" />
            <datalist id="fiado-conocidos">
              {conocidos.map(c => <option key={c.cliente} value={c.cliente} />)}
            </datalist>
          </div>
          <div className="campo">
            <label htmlFor="fiado-cel">Su celular (para recordarle por WhatsApp)</label>
            <input id="fiado-cel" inputMode="tel" maxLength={20} value={telefono} onChange={e => setTelefono(e.target.value)} placeholder="Si ya fió antes, sale solo" />
          </div>
          <button className="big primario" type="submit" disabled={!cliente.trim()}>Fiar {pesos(total)}</button>
          <button className="big ghost" type="button" onClick={() => setFiando(false)}>Cancelar</button>
        </form>
      ) : mixto ? (
        <form className="fiado-form" onSubmit={e => {
          e.preventDefault()
          if (mixtoValido) pagar('MIXTO', undefined, enEfectivo)
        }}>
          <div className="campo">
            <label htmlFor="mixto-efectivo">¿Cuánto pagó en efectivo?</label>
            <CampoNumero id="mixto-efectivo" miles autoFocus value={efectivoTxt} onCambio={setEfectivoTxt} placeholder="Ej. 5.000" />
          </div>
          <p className={enEfectivo >= total && enEfectivo > 0 ? 'aviso' : 'mut'}>
            {enEfectivo <= 0
              ? 'Total ' + pesos(total) + ' · lo que falte se cobra por Nequi'
              : enEfectivo >= total
                ? 'Tiene que ser menos de ' + pesos(total) + ' (si pagó todo en efectivo usa Efectivo)'
                : 'Efectivo ' + pesos(enEfectivo) + ' + Nequi ' + pesos(total - enEfectivo)}
          </p>
          <button className="big primario" type="submit" disabled={!mixtoValido}>Cobrar {pesos(total)}</button>
          <button className="big ghost" type="button" onClick={() => setMixto(false)}>Cancelar</button>
        </form>
      ) : (
        <>
          <div className="pay">
            <button className="big nequi" onClick={() => pagar('NEQUI')}><LogoNequi tam={30} /> Nequi</button>
            <button className="big cash" onClick={() => pagar('EFECTIVO')}><BilleteCOP tam={24} /> Efectivo</button>
          </div>
          <OtrosMedios medios={perfil.medios ?? []} puedeAgregar={!trabajador && !!onGuardarMedios} onElegir={m => pagar('NEQUI', undefined, undefined, undefined, m)} onGuardar={onGuardarMedios} />
          {/* Un toque: abre la cámara y al tomar la foto la venta queda como Nequi, sin más pasos */}
          {conCamara() && <BotonFoto camara className="big nequi foto-nequi" onFoto={f => pagar('NEQUI', undefined, undefined, f)}><Icono nombre="camara" /> Foto del pago · Nequi</BotonFoto>}
          <button type="button" className="link fiado-boton" onClick={() => setMixto(true)}>Pagó mitad y mitad (efectivo + Nequi)</button>
          {!trabajador && perfil.fiados && <button type="button" className="link fiado-boton" onClick={() => setFiando(true)}>Fiado (paga después)</button>}
          {!trabajador && <button type="button" className="link fiado-boton" onClick={() => pagar('REGALO')}><Icono nombre="regalo" /> Regalo (sello de fidelidad)</button>}
          {consumo && !(deServicios(perfil) && p.sinInventario) && (
            <button type="button" className="link fiado-boton" onClick={() => pagar('CONSUMO')}>
              <Icono nombre="vaso" /> Me lo tomo yo · {descuento > 0 ? 'se me descuentan ' + pesos(descuento) : 'gratis, es el del día'}
            </button>
          )}
        </>
      )}
    </>
  )
}

/** En el celular el botón abre la cámara; en un computador no sirve (la foto se agrega luego desde Hoy). */
function conCamara(): boolean {
  return window.matchMedia?.('(pointer: coarse)').matches ?? true
}

/**
 * Lo que va en "Varios a la vez": una fila por sabor (tocarla quita uno), el total con la promo si aplica y los botones
 * para cobrar todo junto. Si pagaron unos en efectivo y otros por Nequi, «Mitad y mitad» pregunta cuánto fue en efectivo.
 */
function Bandeja({ productos, bandeja, promos, trabajador, tarifas, mesa, onQuitar, onVaciar, onCobrar, onGuardarMedios }: {
  tarifas: TarifasDia | null
  /** Si el negocio atiende en mesas: de cuál es esta cuenta. */
  mesa?: string
  productos: Producto[]
  bandeja: Record<number, number>
  promos: Promo[]
  trabajador: boolean
  onQuitar: (p: Producto) => void
  onVaciar: () => void
  onCobrar: (lineas: Linea[], metodo: Metodo, medio?: string) => void
  onGuardarMedios?: (medios: string[]) => Promise<void>
}) {
  const perfil = usePerfil()
  const [mixto, setMixto] = useState(false)
  const [efectivoTxt, setEfectivoTxt] = useState('')
  const cobrando = useRef(false) // un doble toque no puede registrar dos veces lo mismo
  const lineas = productos.filter(p => bandeja[p.id]).map(p => ({ p, cantidad: bandeja[p.id] }))
  const unidades = lineas.reduce((a, l) => a + l.cantidad, 0)
  const normal = lineas.reduce((a, l) => a + l.p.precio * l.cantidad, 0)
  const [sinPromo, setSinPromo] = useState(false)
  const [conVueltas, setConVueltas] = useState(false)
  // Una mesa pide cosas varias veces: la bandeja se queda chica (para que se vea el menú) hasta que se toca «Cobrar»
  const [pagando, setPagando] = useState(false)
  const mostrarPago = !mesa || pagando
  const conPromo = totalConPromos(promos, lineas)
  const hayPromo = conPromo < normal
  const usar = hayPromo && !sinPromo ? promos : []
  const total = usar.length ? conPromo : normal
  const enEfectivo = aEntero(efectivoTxt)
  const mixtoValido = enEfectivo > 0 && enEfectivo < total

  const cobrar = (m: Metodo, efectivo?: number, medio?: string) => {
    if (cobrando.current || !lineas.length) return
    cobrando.current = true
    vibrar()
    onCobrar(cobrarLineas(lineas, m, usar, efectivo), m, medio)
    setSinPromo(false)
    setMixto(false)
    setPagando(false)
    setEfectivoTxt('')
    window.setTimeout(() => { cobrando.current = false }, 400)
  }

  return (
    <>
      {/* La bandeja va fija abajo: este hueco deja ver los últimos productos */}
      <div className="bandeja-hueco" style={{ height: lineas.length ? (mostrarPago ? (hayPromo ? 254 : 210) + (conVueltas ? 150 : 44) + (mesa ? 52 : 0) : 178) : 70 }} aria-hidden="true" />
      <div className="bandeja" role="region" aria-label="Varios a la vez">
        {lineas.length ? (
          <>
            {mesa && <p className="bandeja-mesa">Cuenta de <b>{mesa}</b> · {unidades} {unidades === 1 ? 'pedido' : 'pedidos'}</p>}
            <div className="bandeja-items">
              {lineas.map(l => (
                <button type="button" key={l.p.id} onClick={() => onQuitar(l.p)} aria-label={'Quitar un ' + l.p.nombre}>
                  {l.cantidad}× {l.p.sabor} <span aria-hidden="true">−</span>
                </button>
              ))}
            </div>
            <div className="bandeja-total">
              <b>{unidades} · {pesos(total)}</b>
              {total < normal && <small>con promo · ahorran {pesos(normal - total)}</small>}
              {tarifas && <small>· ganas {pesos(ganasCon(tarifas, cobrarLineas(lineas, 'EFECTIVO', usar)))}</small>}
              <button type="button" className="link" onClick={() => { setSinPromo(false); onVaciar() }}>Vaciar</button>
            </div>
            {mostrarPago ? (
              <>
                {hayPromo && <InterruptorPromo conPromo={conPromo} normal={normal} sinPromo={sinPromo} onCambio={setSinPromo} />}
                <Vueltas total={total} onAbrir={setConVueltas} />
                <div className="pay">
                  <button className="big nequi" onClick={() => cobrar('NEQUI')}><LogoNequi tam={28} /> Nequi</button>
                  <button className="big cash" onClick={() => cobrar('EFECTIVO')}><BilleteCOP tam={22} /> Efectivo</button>
                </div>
                <OtrosMedios medios={perfil.medios ?? []} puedeAgregar={!trabajador && !!onGuardarMedios} onElegir={m => cobrar('NEQUI', undefined, m)} onGuardar={onGuardarMedios} />
                <button type="button" className="link fiado-boton" onClick={() => setMixto(true)}>Unos en efectivo y otros por Nequi</button>
                {mesa && <button type="button" className="link fiado-boton" onClick={() => setPagando(false)}>Seguir pidiendo</button>}
              </>
            ) : (
              <button type="button" className="big primario" onClick={() => setPagando(true)}>Cobrar {pesos(total)}</button>
            )}
          </>
        ) : (
          <p className="mut" style={{ margin: 0, textAlign: 'center' }}>
            {mesa
              ? <>Toca lo que pidieron en <b>{mesa}</b>. La cuenta queda abierta hasta que cobres.</>
              : <>Toca una vez por cada cosa que {trabajador ? 'vendiste' : 'te estén comprando'}. Al final cobras todo junto.</>}
          </p>
        )}
      </div>
      <Sheet abierto={mixto} onCerrar={() => setMixto(false)}>
        <form className="fiado-form" onSubmit={e => { e.preventDefault(); if (mixtoValido) cobrar('MIXTO', enEfectivo) }}>
          <h2>{unidades} por {pesos(total)}</h2>
          <div className="campo">
            <label htmlFor="bandeja-efectivo">¿Cuánto te pagaron en efectivo en total?</label>
            <CampoNumero id="bandeja-efectivo" miles autoFocus value={efectivoTxt} onCambio={setEfectivoTxt} placeholder="Ej. 12.000" />
          </div>
          <p className={enEfectivo >= total && enEfectivo > 0 ? 'aviso' : 'mut'}>
            {enEfectivo <= 0
              ? 'Lo que falte se cuenta como Nequi'
              : enEfectivo >= total
                ? 'Tiene que ser menos de ' + pesos(total) + ' (si todo fue en efectivo usa Efectivo)'
                : 'Efectivo ' + pesos(enEfectivo) + ' + Nequi ' + pesos(total - enEfectivo)}
          </p>
          <button className="big primario" type="submit" disabled={!mixtoValido}>Cobrar {pesos(total)}</button>
          <button className="big ghost" type="button" onClick={() => setMixto(false)}>Cancelar</button>
        </form>
      </Sheet>
    </>
  )
}

/**
 * ¿Se vendió con promo o al precio normal? Sale solo cuando la compra arma un combo. Viene en «Con promo» (lo normal
 * en la calle) y con un toque pasa a «Sin promo», así lo anotado cuadra con la plata que de verdad recibió.
 */
function InterruptorPromo({ conPromo, normal, sinPromo, onCambio }: {
  conPromo: number
  normal: number
  sinPromo: boolean
  onCambio: (sin: boolean) => void
}) {
  return (
    <div className="interruptor-promo" role="group" aria-label="¿Le cobraste la promo?">
      <button type="button" className={!sinPromo ? 'on' : ''} aria-pressed={!sinPromo} onClick={() => onCambio(false)}>
        <Icono nombre="fuego" /> Con promo <b>{pesos(conPromo)}</b>
      </button>
      <button type="button" className={sinPromo ? 'on sin' : ''} aria-pressed={sinPromo} onClick={() => onCambio(true)}>
        Sin promo <b>{pesos(normal)}</b>
      </button>
    </div>
  )
}

/** Lo que gana el trabajador con esas líneas: su tarifa (la de promo si se cobró por debajo del precio) o su %. */
function ganasCon(t: TarifasDia, lineas: LineaCobrada[]): number {
  return lineas.reduce((a, l) => {
    const cobrado = l.total ?? l.p.precio * l.cantidad
    if (t.porcentaje !== null) return a + Math.floor(cobrado * t.porcentaje / 100)
    const tarifa = l.p.tipo === 'CREMOSO' ? t.cremoso : l.p.tipo === 'GRANDE' ? t.grande : l.p.tipo === 'CERVEZA' ? t.cerveza : t.normal
    const enPromo = cobrado < l.p.precio * l.cantidad && t.promo > 0
    return a + (enPromo ? t.promo : tarifa) * l.cantidad
  }, 0)
}

/**
 * Los otros medios de pago del negocio (Daviplata, tarjeta…) como botones chicos debajo de Nequi y efectivo, y para el
 * dueño «Medio de pago» que abre el selector. Un toque en uno cobra igual que Nequi, anotando el nombre.
 */
function OtrosMedios({ medios, puedeAgregar, onElegir, onGuardar }: {
  medios: string[]
  puedeAgregar: boolean
  onElegir: (m: string) => void
  onGuardar?: (m: string[]) => Promise<void>
}) {
  const [abierto, setAbierto] = useState(false)
  if (!medios.length && !puedeAgregar) return null
  return (
    <>
      <div className="pay-medios">
        {medios.map(m => (
          <button type="button" key={m} className="medio-boton" onClick={() => onElegir(m)}><LogoMedio nombre={m} tam={22} /> {m}</button>
        ))}
        {puedeAgregar && (
          <button type="button" className="medio-boton agregar" onClick={() => setAbierto(true)}>
            <Icono nombre="mas" tam={16} /> {medios.length ? 'Medios' : 'Agregar medio de pago'}
          </button>
        )}
      </div>
      {puedeAgregar && onGuardar && (
        <Sheet abierto={abierto} onCerrar={() => setAbierto(false)}>
          <h2>Medios de pago</h2>
          <SelectorMedios actuales={medios} onGuardar={async m => { await onGuardar(m); setAbierto(false) }} />
        </Sheet>
      )}
    </>
  )
}
