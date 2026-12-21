import { useEffect, useState } from 'react'
import { ConfirmarPago } from '../componentes/PagoTrabajador'
import { api, sesion } from '../api'
import { usaCarga, vendidasHoy } from '../carga'
import { BotonRecargar } from '../componentes/BotonRecargar'
import { InterruptorSonido } from '../componentes/InterruptorSonido'
import { CuantoTeHaces } from '../componentes/CuantoTeHaces'
import { EntregaAlDueno } from '../componentes/EntregaAlDueno'
import { Icono } from '../componentes/Icono'
import { Personaje } from '../componentes/Personaje'
import { Sheet } from '../componentes/Sheet'
import { deCaja, deServicios, usePalabras, usePerfil } from '../perfil'
import { useRecibo } from '../componentes/ReciboImpreso'
import { ventasDeLaCompra } from '../recibo'
import { pesos } from '../formato'
import { PagoPreferido } from '../componentes/PagoPreferido'
import { NOMBRE_PAGO } from '../pagos'
import { TerminosTrabajo } from '../componentes/TerminosTrabajo'
import { ComprobanteDeVenta, useComprobantesPendientes } from '../componentes/FotoComprobante'
import { MisNotas } from '../componentes/NotasTrabajador'
import { tarifasEnCalle } from '../calle'
import type { CierreTurno, Estado, FrecuenciaPago, NotaTrabajador, PagoEquipo, PrestamoEquipo, TarifasDia, Terminos, VentaReciente } from '../tipos'

/** Las filas de lo que gana por cada tipo de granizado (solo los que tienen tarifa). */
function FilasTarifas({ t, promo }: { t: TarifasDia; promo: string }) {
  return (
    <>
      <div className="row"><span>Normal</span><b>{pesos(t.normal)}</b></div>
      {t.cremoso > 0 && <div className="row"><span>Cremoso</span><b>{pesos(t.cremoso)}</b></div>}
      {t.grande > 0 && <div className="row"><span>Grande</span><b>{pesos(t.grande)}</b></div>}
      {t.cerveza > 0 && <div className="row"><span>Cerveza</span><b>{pesos(t.cerveza)}</b></div>}
      {t.promo > 0 && <div className="row"><span>{promo}</span><b>{pesos(t.promo)}</b></div>}
    </>
  )
}

/** El día de un trabajador: lo suyo y nada más (sin costos, ganancia ni lo de los demás). */
export function MiDia({ estado, pago, onElegirPago, onDeshacer, onVerGuia, avisar, notas, onNotaLeida }: {
  /** Repetir la guía de cómo se usa la app. */
  onVerGuia: () => void
  /** Las notas que le dejó el dueño (las sin leer arriba). */
  notas: NotaTrabajador[]
  onNotaLeida: (id: number) => Promise<void>
  estado: Estado
  avisar: (m: string) => void
  pago: FrecuenciaPago | null
  onElegirPago: (f: FrecuenciaPago) => Promise<void>
  onDeshacer: (v: VentaReciente) => Promise<void>
}) {
  const pal = usePalabras()
  // Cajero: sin comisión ni carga. Ve la plata que recibió y lo que hay en el inventario del local
  const perfil = usePerfil()
  const [imprimirRecibo, reciboNodo] = useRecibo()
  const caja = deCaja(perfil)
  const inventario = estado.productos.filter(p => !p.sinInventario)
  const h = estado.hoy
  const [borrar, setBorrar] = useState<VentaReciente | null>(null)
  const [cierre, setCierre] = useState<CierreTurno | null>(null)
  const [cerrando, setCerrando] = useState(false)
  const [errorCierre, setErrorCierre] = useState('')
  const [terminos, setTerminos] = useState<Terminos | null>(null)
  const [cambiandoPago, setCambiandoPago] = useState(false)
  const premios = estado.premios
  const [pagos, setPagos] = useState<PagoEquipo[]>([])
  const [base, setBase] = useState(0)
  const [confirmando, setConfirmando] = useState(false)
  const pagoPendiente = pagos.find(p => p.estado === 'PENDIENTE') ?? null
  const consumidos = premios?.consumidos ?? 0
  const descuento = premios?.descuento ?? 0
  const faltantes = premios?.faltantes ?? 0
  const ganado = premios ? premios.comision + premios.premio - descuento - faltantes : 0
  const [prestamos, setPrestamos] = useState<PrestamoEquipo[]>([])
  const prestado = prestamos.reduce((a, p) => a + p.monto, 0)
  const fotosEsperando = useComprobantesPendientes()
  // Con el plan de la calle prendido, lo que gana en una salida es otro: se le muestra aparte si cambia algo
  const calle = estado.calle
  const tarifasCalle = tarifasEnCalle(premios?.tarifas ?? null, calle, true)
  const enLaCalle = !!(calle?.activo && premios?.tarifas && tarifasCalle && premios.tarifas.porcentaje === null
    && (tarifasCalle.normal !== premios.tarifas.normal || tarifasCalle.cremoso !== premios.tarifas.cremoso
      || tarifasCalle.grande !== premios.tarifas.grande || tarifasCalle.cerveza !== premios.tarifas.cerveza
      || tarifasCalle.promo !== premios.tarifas.promo))

  useEffect(() => {
    let vivo = true
    api.miBase().then(b => { if (vivo) setBase(b.total) }).catch(() => { /* se vuelve a pedir al abrir */ })
    api.misPagos().then(l => { if (vivo) setPagos(l) }).catch(() => { /* sin señal: se vuelve a pedir al abrir */ })
    api.misPrestamos().then(l => { if (vivo) setPrestamos(l) }).catch(() => { /* sin señal */ })
    return () => { vivo = false }
  }, [])

  const responderPago = async (recibido: boolean, firma?: string) => {
    if (!pagoPendiente) return
    try {
      const nuevo = await api.responderPago(pagoPendiente.id, recibido, firma)
      setPagos(l => l.map(p => (p.id === nuevo.id ? nuevo : p)))
      setConfirmando(false)
    } catch (e) {
      setErrorCierre(e instanceof Error ? e.message : 'No se pudo guardar tu respuesta. Revisa la señal.')
    }
  }

  const verTerminos = () => { api.terminos().then(setTerminos).catch(() => setErrorCierre('No se pudieron traer los términos, revisa la señal.')) }

  const cerrarDia = async () => {
    setCerrando(true)
    setErrorCierre('')
    try {
      setCierre(await api.cerrarTurno())
    } catch {
      setErrorCierre('No se pudo cerrar. Revisa la señal e intenta otra vez.')
    } finally {
      setCerrando(false)
    }
  }
  // Su "stock" es lo que le queda de la carga; lo que llevó = lo que le queda + lo que ya vendió
  const filas = estado.productos
    .map(p => {
      const vendi = vendidasHoy(h.porSabor, p)
      return { p, vendi, queda: p.stock, llevo: p.stock + vendi }
    })
    .filter(f => f.llevo > 0)
  const llevo = filas.reduce((a, f) => a + f.llevo, 0)
  const queda = filas.reduce((a, f) => a + f.queda, 0)

  return (
    <section>
      <div className="mi-hero">
        <div className="mi-hero-texto">
          <span className="mi-hero-saludo">{sesion.nombre ? 'Hola, ' + sesion.nombre : 'Mi día'}</span>
          <b className="mi-hero-monto">{pesos(premios ? Math.max(0, ganado) : h.total)}</b>
          <span className="mi-hero-pie">{premios ? 'ganado hoy' : 'vendido hoy'} · {pal(h.unidades + ' granizado' + (h.unidades === 1 ? '' : 's'))}</span>
        </div>
        <Personaje nombre="sofia" libre />
      </div>

      <MisNotas notas={notas} onLeida={onNotaLeida} />

      {pagoPendiente && (
        <div className="pago-pendiente">
          <span>El dueño dice que te pagó {pesos(pagoPendiente.monto)}. ¿Es cierto?</span>
          <button onClick={() => setConfirmando(true)}>Responder</button>
        </div>
      )}

      {premios && (
        <div className="list ganado">
          <h3><Icono nombre="moneda" /> Lo que llevas ganado hoy</h3>
          <div className="row"><span>{pal('Comisión por tus ' + premios.vendidas + ' granizados')}</span><b>{pesos(premios.comision)}</b></div>
          {premios.escalones.length > 0 && (
            <div className="row"><span>Premio del día</span><b>{pesos(premios.premio)}</b></div>
          )}
          {descuento > 0 && (
            <div className="row"><span>{consumidos === 1 ? 'El que te tomaste' : 'Los que te tomaste'}</span><b>−{pesos(descuento)}</b></div>
          )}
          {faltantes > 0 && (
            <div className="row"><span>Faltaron en tu carga</span><b>−{pesos(faltantes)}</b></div>
          )}
          <div className="row"><span><b>{ganado < 0 ? 'Quedas debiendo' : 'Total ganado'}</b></span><b>{pesos(Math.abs(ganado))}</b></div>
          {premios.diaPromo && premios.escalones.length > 0 && (
            <p className="mut" style={{ margin: '6px 0 0' }}>
              Hoy es día de promo: se vende más barato, así que los premios son un poco menores que en un día normal.
            </p>
          )}
        </div>
      )}

      {premios && <CuantoTeHaces premios={premios} pago={pago} />}

      {prestado > 0 && (
        <div className="pago-pendiente base-vueltos">
          <span>
            Te prestaron {pesos(prestado)}{prestamos.length > 1 ? ' (' + prestamos.length + ' veces)' : prestamos[0]?.nota ? ' · ' + prestamos[0].nota : ''}.
            {' '}Se te descuenta de tu próximo pago.
          </span>
        </div>
      )}

      {premios?.tarifas && (
        <div className="list">
          <h3><Icono nombre="vaso" /> {pal('Lo que ganas por granizado')}</h3>
          {premios.tarifas.porcentaje !== null ? (
            <p className="mut" style={{ margin: 0 }}>Ganas el {premios.tarifas.porcentaje}% de lo que vendes.</p>
          ) : (
            <>
              {enLaCalle && <p className="mut" style={{ margin: '0 0 2px', fontWeight: 700 }}>En la universidad</p>}
              <FilasTarifas t={premios.tarifas} promo="Vendido en promo (cualquiera)" />
              {enLaCalle && (
                <>
                  <p className="mut" style={{ margin: '10px 0 2px', fontWeight: 700 }}>Saliendo a vender a la calle</p>
                  <FilasTarifas t={tarifasCalle} promo="Vendido en combo (cualquiera)" />
                  {calle.pasajeDueno > 0 ? (
                    <p className="mut" style={{ margin: '6px 0 0' }}>
                      En cada salida el dueño te pone {pesos(calle.pasajeDueno)} del pasaje, y se te devuelve con tu pago.
                    </p>
                  ) : calle.minimoPasaje > 0 && (
                    <p className="mut" style={{ margin: '6px 0 0' }}>
                      Si en una salida vendes menos de {calle.minimoPasaje}, se te devuelve el pasaje con tu pago.
                    </p>
                  )}
                </>
              )}
            </>
          )}
          {(premios.tarifas.promo > 0 || premios.tarifas.rebajaPromo > 0) && (
            <p className={premios.diaPromo ? 'aviso' : 'mut'} style={{ margin: '6px 0 0' }}>
              {premios.diaPromo ? 'Hoy hay promo: ' : 'Los días de promo '}
              {premios.tarifas.porcentaje === null && premios.tarifas.promo > 0 ? pal('cada granizado que vendas en promo te deja ') + pesos(premios.tarifas.promo) : pal('el granizado sale más barato')}
              {premios.tarifas.rebajaPromo > 0 ? ' y los premios bajan ' + pesos(premios.tarifas.rebajaPromo) : ''}
              . Los que vendas sueltos te dejan lo normal.
            </p>
          )}
        </div>
      )}

      {base > 0 && (
        <div className="pago-pendiente base-vueltos">
          <span>Llevas {pesos(base)} de base para vueltos. Se la devuelves al dueño cuando termines.</span>
        </div>
      )}

      <div className="list recaudo">
        <h3><Icono nombre="cara" /> Lo que recaudaste</h3>
        <div className="recaudo-fila">
          <span>{pal(h.unidades + ' granizado' + (h.unidades === 1 ? '' : 's'))}</span>
          <span>{pesos(h.efectivo)} efectivo</span>
          <span>{pesos(h.nequi)} Nequi</span>
        </div>
        <p className="mut" style={{ margin: 0 }}>
          Total {pesos(h.total)}. El efectivo se lo entregas al dueño; el Nequi ya le llegó a él.
        </p>
      </div>

      {premios && !deServicios(perfil) && (
        <div className="regalo">
          <Personaje nombre="nova" libre />
          <p>
            {premios.gratis > consumidos
              ? <><b>{pal('Tu granizado del día:')}</b> tienes derecho a tomarte {premios.gratis === 1 ? '1' : premios.gratis} sin costo, te lo ganaste. Del siguiente en adelante se cobra al precio de venta.</>
              : premios.gratis > 0
                ? <><b>Ya te tomaste el del día.</b> Si quieres otro, se cobra al precio de venta y se descuenta de tu pago.</>
                : <>{pal('Los granizados del puesto son para vender.')} Si te tomas uno, se cobra al precio de venta y se descuenta de tu pago.</>}
            {' '}{pal('Anótalo en Vender: toca el sabor y luego')} <b>«Me lo tomo yo»</b>.
            {consumidos > 0 && <> Hoy llevas {consumidos}{descuento > 0 ? ': se te descuentan ' + pesos(descuento) : ', sin costo'}.</>}
          </p>
        </div>
      )}

      {!usaCarga(estado.productos) ? null : caja ? inventario.length > 0 && (
        <div className="list">
          <h3><Icono nombre="caja" /> Lo que hay en inventario</h3>
          {inventario.map(p => (
            <div className="row" key={p.id}>
              <span>{p.nombre}</span>
              <b className={p.stock <= p.stockMinimo ? 'aviso' : ''}>{p.stock <= 0 ? 'Agotado' : p.stock}</b>
            </div>
          ))}
          <p className="mut" style={{ margin: '6px 0 0' }}>Solo el dueño lo cambia. Si algo no cuadra, avísale.</p>
        </div>
      ) : (
      <div className="list">
        <h3><Icono nombre="caja" /> Lo que llevé hoy</h3>
        {filas.length ? (
          <>
            <div className={'carga-totales' + (consumidos > 0 ? ' cuatro' : '')}>
              <div><b>{llevo}</b><span>llevé</span></div>
              <div><b>{h.unidades}</b><span>vendí</span></div>
              {consumidos > 0 && <div><b>{consumidos}</b><span>me tomé</span></div>}
              <div><b>{queda}</b><span>me quedan</span></div>
            </div>
            {filas.map(f => (
              <div className="sabor-fila" key={f.p.id}>
                <div className="sabor-info">
                  <div className="sabor-cabeza"><b>{f.p.nombre}</b><b>{f.vendi} / {f.llevo}</b></div>
                  <div className="sabor-pie">
                    <span className="mut">{f.queda === 0 ? 'se acabó' : 'te quedan ' + f.queda}</span>
                  </div>
                </div>
              </div>
            ))}
          </>
        ) : <p className="mut" style={{ margin: 0 }}>Nada cargado por ahora. Pídele al dueño que te anote lo que sacas a vender.</p>}
      </div>
      )}

      <EntregaAlDueno />

      {estado.ultimas.length ? (
        <div className="list">
          <h3><Icono nombre="reloj" /> Mis ventas de hoy</h3>
          <p className="mut" style={{ margin: '0 0 6px' }}>
            {estado.ultimas.length} venta{estado.ultimas.length === 1 ? '' : 's'}
            {' · '}{estado.ultimas.filter(u => u.metodo !== 'CONSUMO' && u.metodo !== 'FALTANTE').reduce((a, u) => a + (u.cantidad ?? 1), 0)} {pal('granizados')} vendidos (una venta puede traer varios).
            {' '}Toca una para agregarle la foto del comprobante o borrarla si te equivocaste.
          </p>
          {estado.ultimas.map(u => (
            <button type="button" className="pago-fila" key={u.clientUid} onClick={() => setBorrar(u)}>
              <span className={'pago-avatar ' + (u.metodo === 'EFECTIVO' ? 'e' : 'n')}>
                <Icono nombre={u.metodo === 'EFECTIVO' ? 'billete' : 'celular'} />
              </span>
              <div className="pago-info">
                <b>{u.metodo === 'EFECTIVO' ? 'Efectivo' : u.metodo === 'MIXTO' ? 'Efectivo + Nequi' : u.metodo === 'CONSUMO' ? 'Me lo tomé yo' : u.metodo === 'FALTANTE' ? 'Faltó en tu carga' : u.medio ?? 'Nequi'}</b>
                <span className="mut">
                  {(u.cantidad ?? 1) > 1 ? u.cantidad + '× ' : ''}{u.sabor} · {u.hora}{u.pendiente && <span className="pend-tag" title="Sin subir"> <Icono nombre="reloj" tam={12} /></span>}
                  {u.mesa && <span className="quien-tag" title="Mesa"> · {u.mesa}</span>}
                  {u.enPromo && <span className="promo-tag" title="Vendida con promo"> · <Icono nombre="fuego" tam={12} /> promo</span>}
                  {(u.comprobante || fotosEsperando.has(u.clientUid)) && <span title="Tiene foto del comprobante"> · <Icono nombre="clip" tam={12} /></span>}
                </span>
              </div>
              <b>{u.metodo === 'CONSUMO' || u.metodo === 'FALTANTE' ? ((u.cargo ?? 0) > 0 ? '−' + pesos(u.cargo ?? 0) : 'gratis') : pesos(u.total)}</b>
            </button>
          ))}
        </div>
      ) : <div className="vacio"><Personaje nombre="sofia" />Aún no has vendido hoy</div>}

      <div className="acciones">
        <button className="big" onClick={() => void cerrarDia()} disabled={cerrando}>{cerrando ? 'Cerrando…' : caja ? 'Terminé mi turno' : 'Terminé mi día'}</button>
        {errorCierre && <p className="aviso" style={{ textAlign: 'center' }}>{errorCierre}</p>}
        {!caja && (
          <>
            <button className="big ghost" onClick={() => setCambiandoPago(true)}>
              {pago ? 'Me pagan ' + NOMBRE_PAGO[pago] + ' · cambiar' : 'Escoger cada cuánto me pagan'}
            </button>
            <button className="big ghost" onClick={verTerminos}>Ver mis términos del trabajo</button>
          </>
        )}
        <button className="big ghost" onClick={onVerGuia}>Ver cómo se usa la app</button>
        <InterruptorSonido />
        <BotonRecargar />
        <button className="big peligro" onClick={() => sesion.cerrar()}>Cerrar sesión</button>
      </div>

      <Sheet abierto={cambiandoPago} onCerrar={() => setCambiandoPago(false)}>
        <PagoPreferido actual={pago} onElegir={async f => { await onElegirPago(f); setCambiandoPago(false) }} />
      </Sheet>

      <Sheet abierto={confirmando && !!pagoPendiente} onCerrar={() => setConfirmando(false)}>
        {pagoPendiente && <ConfirmarPago pago={pagoPendiente} onResponder={responderPago} />}
      </Sheet>

      <Sheet abierto={!!terminos} onCerrar={() => setTerminos(null)}>
        {terminos && <TerminosTrabajo terminos={terminos} />}
      </Sheet>

      <Sheet abierto={!!cierre} onCerrar={() => setCierre(null)}>
        {cierre && caja && (
          <>
            <Personaje nombre="exito" />
            <h2>{cierre.entregar >= 0 ? 'Entrega ' + pesos(cierre.entregar) : 'Te deben ' + pesos(-cierre.entregar)}</h2>
            <p className="recaudo-cierre">
              {pesos(cierre.efectivo)} en efectivo{cierre.base > 0 && <> más {pesos(cierre.base)} de tu base para vueltos</>}.
              {' '}Por Nequi entraron {pesos(cierre.nequi)}, que ya le llegaron al dueño. Vendiste {pesos(cierre.total)} en total.
            </p>
            <p className="mut">El dueño ya lo puede ver en su caja.</p>
            <div className="acciones">
              <button className="big" onClick={() => setCierre(null)}>Listo</button>
            </div>
          </>
        )}
        {cierre && !caja && (
          <>
            <Personaje nombre="exito" />
            {cierre.comision + cierre.bonos > 0
              ? <h2>Hoy ganaste {pesos(cierre.comision + cierre.bonos)}</h2>
              : <h2>{cierre.entregar >= 0 ? 'Entrega ' + pesos(cierre.entregar) : 'Te deben ' + pesos(-cierre.entregar)}</h2>}
            <p>
              Vendiste {cierre.unidades}: {pesos(cierre.comision)} de comisión
              {cierre.bonos > 0 && <> y {pesos(cierre.bonos)} de premio por la meta</>}.
            </p>
            {(cierre.pasajes ?? 0) > 0 && (
              <p>Se te devuelven {pesos(cierre.pasajes ?? 0)} de pasajes de la calle: ya van restados de lo que entregas.</p>
            )}
            {(cierre.faltantes ?? 0) > 0 && (
              <p>{pal('Faltaron granizados en tu carga:')} se te descuentan {pesos(cierre.faltantes ?? 0)} al precio de venta, que ya van dentro de lo que entregas.</p>
            )}
            {(cierre.consumidos ?? 0) > 0 && (
              <p>
                Te tomaste {cierre.consumidos}: {(cierre.consumos ?? 0) > 0
                  ? <>se te descuentan {pesos(cierre.consumos ?? 0)}, que ya van dentro de lo que entregas.</>
                  : <>sin costo, {cierre.consumidos === 1 ? 'era el' : 'eran los'} del día.</>}
              </p>
            )}
            {cierre.comision + cierre.bonos > 0 && (
              <p className="recaudo-cierre">
                {cierre.entregar >= 0 ? 'Entrega ' + pesos(cierre.entregar) : 'Te deben ' + pesos(-cierre.entregar)}
                {' '}({pesos(cierre.efectivo)} en efectivo{cierre.base > 0 && <> más {pesos(cierre.base)} de tu base para vueltos</>} y {pesos(cierre.nequi)} por Nequi, {pesos(cierre.total)} en total).
              </p>
            )}
            <p>
              {cierre.devuelve.length
                ? 'Devuelve: ' + cierre.devuelve.map(f => f.queda + ' ' + f.nombre).join(', ')
                : 'No devuelves nada.'}
            </p>
            <p className="mut">El dueño ya lo puede ver en su caja.</p>
            <div className="acciones">
              <button className="big" onClick={() => setCierre(null)}>Listo</button>
            </div>
          </>
        )}
      </Sheet>

      <Sheet abierto={!!borrar} onCerrar={() => setBorrar(null)}>
        {borrar && (
          <>
            {borrar.metodo === 'FALTANTE' ? (
              <>
                <h2>Faltó en tu carga</h2>
                <p>{borrar.sabor} · se te descuentan {pesos(borrar.cargo ?? 0)} al precio de venta · {borrar.hora}</p>
                <p className="mut">Lo anotó el dueño al cuadrar las cuentas. Si crees que es un error, háblalo con él.</p>
                <div className="acciones"><button className="big ghost" onClick={() => setBorrar(null)}>Listo</button></div>
              </>
            ) : (
              <>
                <h2>{borrar.metodo === 'CONSUMO' ? 'El que te tomaste' : 'Tu venta'}</h2>
                <p>{borrar.sabor} · {borrar.metodo === 'CONSUMO' ? 'salió de tu carga' : pesos(borrar.total)} · {borrar.hora}</p>
                {(borrar.metodo === 'NEQUI' || borrar.metodo === 'MIXTO') && (
                  <ComprobanteDeVenta ventaUid={borrar.clientUid} tiene={!!borrar.comprobante}
                    esperando={fotosEsperando.has(borrar.clientUid)} avisar={avisar} />
                )}
                {borrar.metodo !== 'CONSUMO' && (
                  <button type="button" className="big ghost boton-recibo" onClick={() => imprimirRecibo(ventasDeLaCompra(borrar, estado.ultimas))}>
                    <Icono nombre="recibo" tam={18} /> Imprimir recibo
                  </button>
                )}
                <div className="acciones">
                  <button className="big peligro" onClick={() => { void onDeshacer(borrar); setBorrar(null) }}>
                    {borrar.metodo === 'CONSUMO' ? 'Borrarlo (vuelve a tu carga)' : 'Borrar esta venta'}
                  </button>
                  <button className="big ghost" onClick={() => setBorrar(null)}>Cerrar</button>
                </div>
              </>
            )}
          </>
        )}
      </Sheet>
      {reciboNodo}
    </section>
  )
}
