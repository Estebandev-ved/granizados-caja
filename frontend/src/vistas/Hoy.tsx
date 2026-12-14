import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { api, type ArqueoHoy } from '../api'
import { CampoNumero } from '../componentes/CampoNumero'
import { Icono } from '../componentes/Icono'
import { ResumenCarga } from '../componentes/ResumenCarga'
import { usaCarga } from '../carga'
import { MeDeben } from '../componentes/MeDeben'
import { conPalabra, nombreProveedor, usePerfil, type Perfil } from '../perfil'
import { PedidoEnCamino } from '../componentes/PedidoEnCamino'
import { hitoDeRacha } from '../ritmo'
import { ConsejoNova } from '../componentes/ConsejoNova'
import { ComprobanteDeVenta, GaleriaComprobantes, useComprobantesPendientes } from '../componentes/FotoComprobante'
import { GastosDelMes } from '../componentes/GastosDelMes'
import { avanceDe, avisoAlGastar, leerTopes, type Topes } from '../topes'
import { Personaje } from '../componentes/Personaje'
import { Sheet } from '../componentes/Sheet'
import { pesos, vibrar } from '../formato'
import { diaBogota } from '../estadoLocal'
import { CATEGORIA_TEXTO, COMPRA_MATERIAL, DIAS_ATRAS_GASTO, LUGAR_GASTO, MAX_CATEGORIA, categoriaEscrita, categoriasParaElegir, fechaCorta, mediodiaDe, restarDias } from '../reportes'
import { deQuien, quienesVendieron, TU } from '../quien'
import { notaConDesglose } from '../billetes'
import { ContarBilletes } from '../componentes/ContarBilletes'
import type { CategoriaGasto, Estado, LineaPedido, LugarPlata, Negocio, PedidoSugerido, RecomendacionCompra, SaldoPlata, VentaReciente } from '../tipos'

interface Props {
  estado: Estado
  onDeshacer: (v: VentaReciente) => Promise<void>
  onRecargar: () => Promise<void>
  onLlego: (pedidoId: number, items: LineaPedido[], pagoLugar?: LugarPlata, bono?: number) => void
  onCancelar: (pedidoId: number) => Promise<boolean>
  onGasto: (categoria: CategoriaGasto, concepto: string, monto: number, lugar: LugarPlata, cuando?: number) => void
  onCerrarCaja: (contado: number, nota: string, casa?: number, nequi?: number) => void
  avisar: (m: string) => void
}

type Panel =
  | { tipo: 'pedido'; sugerido: PedidoSugerido | null; error?: boolean; cantidades: Record<number, number>; enviando: boolean; aviso?: string; presupuesto: string; dias?: number; rec?: RecomendacionCompra }
  | { tipo: 'deshacer'; venta: VentaReciente }
  | { tipo: 'gasto'; categoria: CategoriaGasto; monto: string; concepto: string }
  | { tipo: 'cierre'; contado: string; casa: string; nequi: string; nota: string; cargando: boolean; guardado: ArqueoHoy | null; sinSenal: boolean; saldo: SaldoPlata | null }

export function Hoy({ estado, onDeshacer, onRecargar, onLlego, onCancelar, onGasto, onCerrarCaja, avisar }: Props) {
  const fotosEsperando = useComprobantesPendientes()
  const [galeria, setGaleria] = useState(false)
  const conFoto = estado.ultimas.filter(u => u.comprobante)
  const perfil = usePerfil()
  const [panel, setPanel] = useState<Panel | null>(null)
  const [verTodas, setVerTodas] = useState(false)
  // De quién son las ventas de hoy: el filtro sale solo si vendió alguien más que tú
  const [quien, setQuien] = useState<string | null>(null)
  const quienes = quienesVendieron(estado.ultimas)
  const filtradas = deQuien(estado.ultimas, quienes.some(q => q.nombre === quien) ? quien : null)
  const [negocio, setNegocio] = useState<Negocio | null>(null)
  // Cuántos días lleva el negocio: si no hay señal simplemente no se muestra
  useEffect(() => { api.negocio().then(setNegocio).catch(() => { /* sin señal */ }) }, [])
  const h = estado.hoy
  const faltaCosto = estado.productos.some(p => p.costo === 0)

  /** Sin plata: lo ideal según ventas. Con plata: solo lo que alcanza, dejando reserva. */
  const abrirPedido = async (presupuesto?: number, dias?: number) => {
    if (presupuesto === undefined && dias === undefined) {
      setPanel({ tipo: 'pedido', sugerido: null, cantidades: {}, enviando: false, presupuesto: plataGuardada() })
      // Si ya contaste tu plata, el campo llega con el total (y lo puedes cambiar)
      api.plata().then(s => {
        if (!s.contadoEn || s.paraComprar <= 0) return
        setPanel(p => (p?.tipo === 'pedido' && p.presupuesto === plataGuardada() ? { ...p, presupuesto: String(s.paraComprar) } : p))
      }).catch(() => { /* sin señal: queda lo que había */ })
      api.recomendacion()
        .then(rec => setPanel(p => (p?.tipo === 'pedido' ? { ...p, rec } : p)))
        .catch(() => { /* sin recomendación el pedido igual funciona */ })
    } else {
      setPanel(p => (p?.tipo === 'pedido' ? { ...p, sugerido: null, error: false } : p))
    }
    try {
      const sugerido = await api.pedido(presupuesto, dias)
      setPanel(p => (p?.tipo === 'pedido'
        ? { ...p, sugerido, cantidades: Object.fromEntries(sugerido.items.map(i => [i.productoId, i.pedir])) }
        : p))
    } catch {
      setPanel(p => (p?.tipo === 'pedido' ? { ...p, error: true } : p))
    }
  }

  const pedirDeshacer = () => {
    const ultima = estado.ultimas[0]
    if (!ultima) avisar('No hay ventas para deshacer')
    else setPanel({ tipo: 'deshacer', venta: ultima })
  }

  /** Antes de contar mira si la caja ya se cerró hoy, para corregirla en vez de duplicarla. */
  const abrirCierre = () => {
    setPanel({ tipo: 'cierre', contado: '', casa: '', nequi: '', nota: '', cargando: true, guardado: null, sinSenal: false, saldo: null })
    api.plata()
      // Si ya contaste tu plata, casa y Nequi llegan con lo que dice la app (los puedes corregir)
      .then(saldo => setPanel(p => (p?.tipo === 'cierre'
        ? { ...p, saldo, casa: saldo.contadoEn ? String(Math.max(0, saldo.casa)) : p.casa, nequi: saldo.contadoEn ? String(Math.max(0, saldo.nequi)) : p.nequi }
        : p)))
      .catch(() => { /* sin saldo el cierre igual funciona */ })
    api.cierreHoy()
      .then(g => setPanel(p => (p?.tipo === 'cierre'
        ? { ...p, cargando: false, guardado: g, contado: g ? String(g.contado) : '', nota: g?.nota ?? '' }
        : p)))
      .catch(() => setPanel(p => (p?.tipo === 'cierre' ? { ...p, cargando: false, sinSenal: true } : p)))
  }

  return (
    <section>
      {negocio && negocio.dias > 0 && negocio.inicio && (
        <p className="mut" style={{ margin: '0 0 8px', textAlign: 'center', fontSize: 13 }}>
          Día <b>{negocio.dias}</b> de operación · desde el {fechaCorta(negocio.inicio)}
        </p>
      )}
      {estado.pedido && (
        <PedidoEnCamino pedido={estado.pedido} onLlego={onLlego} onCancelar={onCancelar} avisar={avisar} />
      )}

      <div className="cards">
        <div className="card full">
          <div className="k"><Icono nombre="billete" /> Vendido hoy</div>
          <div className="v">{pesos(h.total)}</div>
        </div>
        <div className="card full ganancia">
          <div className="k"><Icono nombre="grafico" /> Ganancia</div>
          <div className="v">{pesos(h.ganancia)}</div>
          <div className="desglose">
            <span>producto {pesos(h.costo)}</span>
            {h.gastos > 0 && <span>gastos {pesos(h.gastos)}</span>}
            {h.mermas > 0 && <span>mermas {pesos(h.mermas)}</span>}
            {(h.equipo ?? 0) > 0 && <span>tu equipo {pesos(h.equipo ?? 0)}</span>}
          </div>
        </div>
        {h.cerveza && h.cerveza.unidades > 0 && (
          <div className="card full ganancia">
            <div className="k"><Icono nombre="vaso" /> Cerveza · {h.cerveza.unidades}</div>
            <div className="v">{pesos(h.cerveza.ganancia)}</div>
            <div className="desglose">
              <span>vendido {pesos(h.cerveza.total)}</span>
              <span>producto {pesos(h.cerveza.costo)}</span>
            </div>
          </div>
        )}
        <div className="card">
          <div className="k"><Icono nombre="vaso" /> {conPalabra(perfil, 'Granizados')}</div>
          <div className="v">{h.unidades - (h.cerveza?.unidades ?? 0)}</div>
        </div>
        <div className="card">
          <div className="k"><Icono nombre="ticket" /> Por venta</div>
          <div className="v">{pesos(h.unidades ? Math.round(h.total / h.unidades) : 0)}</div>
        </div>
      </div>

      {estado.meta.valor > 0 && hitoDeRacha(estado.meta.racha) && (
        <div className="chip-racha">🏅 {hitoDeRacha(estado.meta.racha)?.nombre} · {estado.meta.racha} días seguidos</div>
      )}

      {estado.meta.valor > 0 && estado.meta.racha > 0 && h.total < estado.meta.valor && (
        <ConsejoNova clave="hoy-racha">
          Llevas {estado.meta.racha} día{estado.meta.racha === 1 ? '' : 's'} de racha. Faltan {pesos(estado.meta.valor - h.total)} para mantenerla.
        </ConsejoNova>
      )}

      {faltaCosto && h.unidades > 0 && (
        <p className="aviso">{conPalabra(perfil, 'Pon el costo de tus sabores en Ajustes para saber cuánto ganas de verdad.')}</p>
      )}

      {h.total > 0 && (
        <div className="list">
          <h3><Icono nombre="billetera" /> Nequi vs efectivo</h3>
          <div className="canal">
            <div className="canal-barra"><span style={{ width: (h.total ? Math.round(h.nequi / h.total * 100) : 0) + '%' }} /></div>
            <div className="canal-leyenda">
              <span>{h.total ? Math.round(h.nequi / h.total * 100) : 0}% Nequi · {pesos(h.nequi)}</span>
              <span className="mut">Efectivo {pesos(h.efectivo)}</span>
            </div>
          </div>
        </div>
      )}

      <ResumenCarga productos={estado.productos} porSabor={h.propias ?? h.porSabor} hoy={estado.dia} />

      {h.porSabor.length > 0 && (
        <div className="list">
          <h3><Icono nombre="trofeo" /> {conPalabra(perfil, 'Sabores más pedidos')}</h3>
          {[...h.porSabor].sort((a, b) => b.unidades - a.unidades).map((s, i) => {
            const pct = h.unidades ? Math.round(s.unidades / h.unidades * 100) : 0
            return (
              <div className="sabor-fila" key={s.sabor}>
                <span className="rank">{i + 1}</span>
                <div className="sabor-info">
                  <div className="sabor-cabeza"><b>{s.sabor}</b><b>{s.unidades} u.</b></div>
                  <div className="sabor-pie"><span className="mut">{pct}% del total</span></div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {perfil.fiados && <MeDeben avisar={avisar} versionVentas={estado.ultimas.length} />}

      {estado.ultimas.length ? (
        <div className="list">
          <h3><Icono nombre="reloj" /> Ventas de hoy</h3>
          {quienes.length > 1 && (
            <div className="chips izq quien-filtro">
              <button type="button" className={quien === null ? 'on' : ''} onClick={() => setQuien(null)}>Todas</button>
              {quienes.map(q => (
                <button type="button" key={q.nombre} className={quien === q.nombre ? 'on' : ''} onClick={() => setQuien(q.nombre)}>
                  {q.nombre === TU ? 'Mías' : q.nombre} · {q.unidades}
                </button>
              ))}
            </div>
          )}
          {conFoto.length > 0 && (
            <>
              <button type="button" className="chip-link" onClick={() => setGaleria(g => !g)}>
                {galeria ? 'Ocultar comprobantes' : '📎 Ver comprobantes (' + conFoto.length + ')'}
              </button>
              {galeria && <GaleriaComprobantes ventas={conFoto} />}
            </>
          )}
          <p className="mut" style={{ margin: '0 0 6px' }}>Toca una venta para borrarla si te equivocaste.</p>
          {(verTodas ? filtradas : filtradas.slice(0, 8)).map(u => (
            <button type="button" className="pago-fila" key={u.clientUid}
              onClick={() => setPanel({ tipo: 'deshacer', venta: u })}>
              <span className={'pago-avatar ' + (u.metodo === 'EFECTIVO' ? 'e' : 'n')}>
                <Icono nombre={u.metodo === 'EFECTIVO' ? 'billete' : 'celular'} />
              </span>
              <div className="pago-info">
                <b>{u.metodo === 'EFECTIVO' ? 'Efectivo' : u.metodo === 'FIADO' ? 'Fiado' : u.metodo === 'REGALO' ? 'Regalo 🎁' : u.metodo === 'CONSUMO' ? 'Se lo tomó el trabajador 🥤' : u.metodo === 'FALTANTE' ? 'Faltó en la carga' : u.metodo === 'MIXTO' ? 'Efectivo + Nequi' : 'Nequi'}</b>
                <span className="mut">
                  {quienes.length > 1 && <span className={'quien-tag' + (u.vendedor ? ' equipo' : '')}>{u.vendedor || 'Tú'}</span>}
                  {(u.cantidad ?? 1) > 1 ? u.cantidad + '× ' : ''}{u.sabor} · {u.hora}{u.pendiente && <span className="pend-tag" title="Sin subir"> ⏳</span>}
                  {u.enPromo && <span className="promo-tag" title="Vendida con promo"> · 🔥 promo</span>}
                  {(u.comprobante || fotosEsperando.has(u.clientUid)) && <span title="Tiene foto del comprobante"> · 📎</span>}
                </span>
              </div>
              <b>{u.metodo === 'CONSUMO' || u.metodo === 'FALTANTE' ? ((u.cargo ?? 0) > 0 ? 'le descuentas ' + pesos(u.cargo ?? 0) : 'gratis') : pesos(u.total)}</b>
            </button>
          ))}
          {filtradas.length > 8 && (
            <button type="button" className="chip-link" onClick={() => setVerTodas(v => !v)}>
              {verTodas ? 'Ver menos' : 'Ver todas (' + filtradas.length + ')'}
            </button>
          )}
        </div>
      ) : <div className="vacio"><Personaje nombre="sofia" />Aún no hay ventas hoy</div>}

      <GastosDelMes estado={estado} avisar={avisar} onRecargar={onRecargar} />

      <div className="acciones">
        {/* El pedido sale de lo que se cuenta: a un salón que solo presta servicios no le sirve */}
        {usaCarga(estado.productos) && (
          <button className="accion accion-pedido" onClick={() => void abrirPedido()}>
            <span className="accion-icono"><Icono nombre="camion" /></span>
            <span className="accion-texto">
              <b>Armar pedido</b>
              <small>Al proveedor, por WhatsApp</small>
            </span>
          </button>
        )}
        <div className="acciones-grid">
          <button className="accion accion-gasto" onClick={() => setPanel({ tipo: 'gasto', categoria: 'HIELO', monto: '', concepto: '' })}>
            <span className="accion-icono"><Icono nombre="moneda" /></span>
            <b>Gasto</b>
          </button>
          <button className="accion accion-cierre" onClick={abrirCierre}>
            <span className="accion-icono"><Icono nombre="candado" /></span>
            <b>Cerrar caja</b>
          </button>
          <button className="accion accion-deshacer" onClick={pedirDeshacer}>
            <span className="accion-icono"><Icono nombre="flecha" /></span>
            <b>Deshacer venta</b>
          </button>
          <button className="accion accion-recargar" onClick={() => { avisar('Recargando…'); void onRecargar() }}>
            <span className="accion-icono"><Icono nombre="refrescar" /></span>
            <b>Recargar</b>
          </button>
        </div>
      </div>

      <Sheet abierto={!!panel} onCerrar={() => setPanel(null)}>
        {panel?.tipo === 'pedido' && (
          <PanelPedido
            sugerido={panel.sugerido}
            error={panel.error}
            aviso={panel.aviso}
            cantidades={panel.cantidades}
            enviando={panel.enviando}
            presupuesto={panel.presupuesto}
            rec={panel.rec}
            onPresupuesto={v => setPanel(p => (p?.tipo === 'pedido' ? { ...p, presupuesto: v } : p))}
            onAjustar={() => {
              const n = Number(panel.presupuesto)
              if (!n) return
              try { localStorage.setItem(CLAVE_PLATA, String(n)) } catch { /* sin storage no pasa nada */ }
              abrirPedido(n, panel.dias)
            }}
            onDias={d => {
              setPanel(p => (p?.tipo === 'pedido' ? { ...p, dias: d } : p))
              abrirPedido(Number(panel.presupuesto) || undefined, d)
            }}
            onCantidad={(id, n) => setPanel(p => (p?.tipo === 'pedido' ? { ...p, cantidades: { ...p.cantidades, [id]: n } } : p))}
            onEnviar={() => {
              if (panel.enviando) return
              enviar(perfil, panel, setPanel, avisar, onRecargar)
            }}
          />
        )}
        {panel?.tipo === 'gasto' && (
          <PanelGasto usadas={estado.categoriasGasto} gastosMes={estado.gastosMes ?? {}} topes={leerTopes(estado.topesGasto)}
            onGuardar={(categoria, concepto, monto, lugar, dia) => {
            setPanel(null)
            vibrar()
            onGasto(categoria, concepto, monto, lugar, dia ? mediodiaDe(dia) : undefined)
            // Si el gasto es de este mes y con él la categoría llega a su tope, se avisa en vez del "anotado"
            const delMes = !dia || dia.slice(0, 7) === diaBogota().slice(0, 7)
            const tope = leerTopes(estado.topesGasto)[categoria] ?? 0
            const aviso = delMes ? avisoAlGastar(avanceDe(categoria, estado.gastosMes?.[categoria] ?? 0, tope), monto) : null
            avisar(aviso ?? '✓ Gasto de ' + pesos(monto) + ' anotado' + (dia ? ' para el ' + fechaCorta(dia) : '') + ' · ' + LUGAR_GASTO[lugar].replace(/^D/, 'd'))
          }} />
        )}
        {panel?.tipo === 'cierre' && (
          <PanelCierre hoy={estado.hoy} esperado={esperadoCierre(panel.saldo, estado.hoy.efectivo)} contado={panel.contado}
            casa={panel.casa} nequi={panel.nequi} nota={panel.nota} saldo={panel.saldo}
            cargando={panel.cargando} guardado={panel.guardado} sinSenal={panel.sinSenal}
            onCambio={cambio => setPanel(p => (p?.tipo === 'cierre' ? { ...p, ...cambio } : p))}
            onGuardar={(contado, nota, casa, nequi) => {
              setPanel(null)
              vibrar()
              onCerrarCaja(contado, nota, casa, nequi)
              avisar('✓ Caja cerrada · ' + resumenCierre(esperadoCierre(panel.saldo, estado.hoy.efectivo), contado))
            }} />
        )}
        {panel?.tipo === 'deshacer' && (
          <>
            <h2>{panel.venta.metodo === 'FALTANTE' ? 'Faltante de la carga' : 'Esta venta'}</h2>
            <p>{panel.venta.sabor} · {panel.venta.metodo === 'FALTANTE' ? 'le descuentas ' + pesos(panel.venta.cargo ?? 0) : pesos(panel.venta.total)} · {panel.venta.hora}</p>
            {(panel.venta.metodo === 'NEQUI' || panel.venta.metodo === 'MIXTO') && (
              <ComprobanteDeVenta ventaUid={panel.venta.clientUid} tiene={!!panel.venta.comprobante}
                esperando={fotosEsperando.has(panel.venta.clientUid)} avisar={avisar} />
            )}
            <p className="mut">{conPalabra(perfil, 'Si la borras, el sabor vuelve al inventario')}{panel.venta.metodo === 'FALTANTE' ? ' y ya no se le descuenta.' : ' y la plata sale del día.'}</p>
            <div className="pay">
              <button className="big ghost" onClick={() => setPanel(null)}>Cancelar</button>
              <button className="big rojo" onClick={() => { setPanel(null); void onDeshacer(panel.venta) }}>Borrar venta</button>
            </div>
          </>
        )}
      </Sheet>
    </section>
  )
}

/** Arma el pedido con las cantidades editadas, lo registra y abre WhatsApp. Necesita señal. */
async function enviar(
  perfil: Perfil,
  panel: Extract<Panel, { tipo: 'pedido' }>,
  setPanel: Dispatch<SetStateAction<Panel | null>>,
  avisar: (m: string) => void,
  onRecargar: () => Promise<void>,
) {
  const sugerido = panel.sugerido
  if (!sugerido) return
  const lineas = sugerido.items
    .map(i => ({ productoId: i.productoId, cantidad: panel.cantidades[i.productoId] ?? 0 }))
    .filter(l => l.cantidad > 0)
  if (!lineas.length) {
    avisar(conPalabra(perfil, 'Sube al menos un sabor'))
    return
  }

  setPanel({ ...panel, enviando: true, aviso: undefined })
  vibrar()
  try {
    const creado = await api.crearPedido(lineas)
    if (creado.link) window.open(creado.link, '_blank', 'noopener')
    setPanel(null)
    avisar('✓ Pedido de ' + creado.totalUnidades + ' unidades armado')
    await onRecargar()
  } catch {
    avisar('⚠️ No se pudo enviar, revisa la señal')
    setPanel(p => (p?.tipo === 'pedido' ? { ...p, enviando: false, aviso: 'No se pudo guardar el pedido. Revisa la señal.' } : p))
  }
}

const CLAVE_PLATA = 'gz_plata_pedido'
const DIAS = [4, 7, 10, 14]

function plataGuardada(): string {
  try { return localStorage.getItem(CLAVE_PLATA) ?? '' } catch { return '' }
}

function PanelPedido({ sugerido, error, aviso, cantidades, enviando, presupuesto, rec, onPresupuesto, onAjustar, onDias, onCantidad, onEnviar }: {
  rec?: RecomendacionCompra
  sugerido: PedidoSugerido | null
  error?: boolean
  aviso?: string
  cantidades: Record<number, number>
  enviando: boolean
  presupuesto: string
  onPresupuesto: (v: string) => void
  onAjustar: () => void
  onDias: (dias: number) => void
  onCantidad: (productoId: number, cantidad: number) => void
  onEnviar: () => void
}) {
  const perfil = usePerfil()
  if (error) return <><Personaje nombre="error" /><h2>Sin conexión</h2><p>El pedido se calcula en el servidor. Intenta cuando tengas señal.</p></>
  const cargando = !sugerido
  const items = sugerido?.items ?? []
  const total = items.reduce((a, i) => a + (cantidades[i.productoId] ?? 0), 0)
  const costo = items.reduce((a, i) => a + (cantidades[i.productoId] ?? 0) * i.costo, 0)
  // El campo de plata y los días siempre se ven (aunque se esté recalculando) para poder cambiarlos
  return (
    <>
      <h2>Armar pedido</h2>
      <p>Edita lo que quieres pedir. Se arma en el servidor y abre WhatsApp.</p>
      <form className="campo" onSubmit={e => { e.preventDefault(); onAjustar() }}>
        <label htmlFor="pedido-plata">¿Cuánta plata tienes para el pedido?</label>
        <CampoNumero id="pedido-plata" miles placeholder="Ej: 150.000" value={presupuesto} onCambio={onPresupuesto} />
        <button type="submit" className="big ghost" disabled={!Number(presupuesto) || cargando}>Ajustar a mi plata</button>
      </form>
      <p className="mut">¿Para cuántos días quieres inventario?</p>
      <div className="chips">
        {DIAS.map(d => {
          const op = rec?.opciones.find(o => o.dias === d)
          return (
            <button type="button" key={d} className={sugerido?.dias === d ? 'on' : ''} onClick={() => onDias(d)}>
              {rec?.recomendado === d ? '⭐ ' : ''}{d} días{op ? ' · ' + pesos(op.costo) : ''}
            </button>
          )
        })}
      </div>
      {rec && (
        <div className="nova-tip">
          <Personaje nombre="nova" libre />
          <p>{rec.motivo}</p>
        </div>
      )}
      {cargando && <p className="mut">Calculando con tus ventas…</p>}
      {sugerido && sugerido.total === 0 && sugerido.disponible === null && (
        <p className="mut">Con {sugerido.dias} días de venta tienes stock suficiente 🙌 {conPalabra(perfil, 'Si quieres pedir igual, sube los sabores que quieras.')}</p>
      )}
      {sugerido && sugerido.disponible !== null && (
        <p className={sugerido.recortado ? 'aviso' : 'mut'}>
          Gasto hasta {pesos(sugerido.disponible)} y dejo {pesos((sugerido.presupuesto ?? 0) - sugerido.disponible)} de reserva.
          {sugerido.recortado ? ' No alcanza para todo, repartí por lo que más se vende.' : ' Te alcanza para todo lo sugerido 🙌'}
        </p>
      )}
      <div className="list pedido-lista">
        {items.map(i => (
          <div className="row" key={i.productoId}>
            <span>{i.sabor}<br /><small className="mut">{i.promedioDia}/día · {i.pedir > 0 ? `sugiere ${i.pedir}` : 'no hace falta'}{i.ideal !== i.pedir ? ` (ideal ${i.ideal})` : ''}</small></span>
            <span className="mini">
              <button aria-label={'Menos ' + i.sabor} onClick={() => onCantidad(i.productoId, Math.max(0, (cantidades[i.productoId] ?? 0) - 1))}>−</button>
              <b className={(cantidades[i.productoId] ?? 0) !== i.pedir ? 'aviso' : ''}>{cantidades[i.productoId] ?? 0}</b>
              <button aria-label={'Más ' + i.sabor} onClick={() => onCantidad(i.productoId, Math.min(1000, (cantidades[i.productoId] ?? 0) + 1))}>+</button>
            </span>
          </div>
        ))}
      </div>
      {aviso && <p className="aviso">{aviso}</p>}
      {costo > 0 && <p className="mut">Vas a pagarle {pesos(costo)} a {nombreProveedor(perfil)}.</p>}
      <button className="big primario" disabled={!total || enviando} onClick={onEnviar}>
        {enviando ? 'Armando…' : `Enviar por WhatsApp · ${total} unidad${total === 1 ? '' : 'es'}`}
      </button>
      {sugerido && !sugerido.tieneProveedor && (
        <p className="aviso">Pon el WhatsApp del proveedor en Ajustes para tener el botón directo.</p>
      )}
    </>
  )
}

/** Con la plata contada en Mi plata, lo esperado es lo que debería haber en la caja; si no, solo el efectivo de hoy. */
function esperadoCierre(saldo: SaldoPlata | null, efectivoHoy: number): number {
  return saldo?.contadoEn ? Math.max(0, saldo.caja) : efectivoHoy
}

/** Qué queda después de contar: cuadró, o cuánto faltó o sobró. */
function resumenCierre(esperado: number, contado: number): string {
  const d = contado - esperado
  if (d === 0) return 'cuadró'
  return (d < 0 ? 'faltaron ' : 'sobraron ') + pesos(Math.abs(d))
}

/** El cierre de caja: cuánto dice la app y cuánto había de verdad. Va a la cola. */
function PanelCierre({ hoy, esperado, contado, casa, nequi, nota, saldo, cargando, guardado, sinSenal, onCambio, onGuardar }: {
  hoy: Estado['hoy']
  saldo: SaldoPlata | null
  esperado: number
  contado: string
  casa: string
  nequi: string
  nota: string
  cargando: boolean
  guardado: ArqueoHoy | null
  sinSenal: boolean
  onCambio: (cambio: { contado?: string; casa?: string; nequi?: string; nota?: string }) => void
  onGuardar: (contado: number, nota: string, casa?: number, nequi?: number) => void
}) {
  const n = Number(contado) || 0
  // Cuántos billetes y monedas de cada valor había en la caja (si lo contó así)
  const [detalle, setDetalle] = useState('')
  const diferencia = n - esperado
  const sinContar = contado === ''
  const contada = !!saldo?.contadoEn
  // La plata de todo el negocio: lo que cuentas en cada lugar; lo que no cuentas se queda como la app lo tiene
  const cajaFinal = sinContar ? (contada ? Math.max(0, saldo!.caja) : 0) : n
  const casaFinal = casa !== '' ? Number(casa) : contada ? Math.max(0, saldo!.casa) : 0
  const nequiFinal = nequi !== '' ? Number(nequi) : contada ? Math.max(0, saldo!.nequi) : 0
  const totalNegocio = cajaFinal + casaFinal + nequiFinal
  // La base de la caja (para vueltos) tampoco es plata para gastar
  const reservaCaja = Math.max(0, Math.min(cajaFinal, saldo?.cajaBase ?? 0))
  const hayTotal = contada || casa !== '' || nequi !== ''
  const apartado = saldo?.apartado ?? 0

  const fila = (etiqueta: string, valor: string, fuerte = false) => (
    <div className="pago-fila">
      <span className={fuerte ? '' : 'mut'}>{fuerte ? <b>{etiqueta}</b> : etiqueta}</span>
      <span style={{ marginLeft: 'auto' }}>{fuerte ? <b>{valor}</b> : valor}</span>
    </div>
  )

  return (
    <form onSubmit={e => {
      e.preventDefault()
      if (sinContar || cargando) return
      // Si contó billete por billete, el desglose de la caja queda en la nota (si cabe)
      onGuardar(n, notaConDesglose(nota, detalle), casa !== '' ? Number(casa) : undefined, nequi !== '' ? Number(nequi) : undefined)
    }}>
      <h2>Cerrar caja</h2>

      <div className="list">
        <h3>Lo de hoy</h3>
        {fila('Vendido hoy', pesos(hoy.total), true)}
        {fila('En efectivo', pesos(hoy.efectivo))}
        {fila('Por Nequi', pesos(hoy.nequi))}
        {fila('Ganancia de hoy', pesos(hoy.ganancia))}
      </div>

      {hayTotal ? (
        <div className="list">
          <h3>Plata total del negocio</h3>
          <div className="pago-fila"><b style={{ fontSize: 28 }}>{pesos(totalNegocio)}</b></div>
          {fila('Efectivo en la caja', pesos(cajaFinal))}
          {fila('Efectivo en la casa', pesos(casaFinal))}
          {fila('En Nequi', pesos(nequiFinal))}
          {apartado > 0 && fila('Apartado en metas', pesos(apartado))}
          {reservaCaja > 0 && fila('Base de la caja (vueltos)', pesos(reservaCaja))}
          {(apartado > 0 || reservaCaja > 0) && fila('Libre para gastar', pesos(totalNegocio - apartado - reservaCaja), true)}
        </div>
      ) : (
        !cargando && <p className="mut">Cuenta abajo cuánto tienes en la caja, en la casa y en Nequi, y la app te dice la plata total del negocio.</p>
      )}

      {cargando && <p className="mut">Mirando si ya cerraste hoy…</p>}

      {!cargando && guardado && (
        <p className="ok-dinero">
          ✓ Ya cerraste hoy: contaste {pesos(guardado.contado)} y {resumenCierre(guardado.esperado, guardado.contado)}.
          Cuenta otra vez si quieres corregirlo.
        </p>
      )}

      {!cargando && sinSenal && (
        <p className="aviso">Sin señal no pude ver si ya cerraste. Cuenta y guarda igual: lo que diga la caja.</p>
      )}

      <p>
        Según la app, en la caja debe haber <b>{pesos(esperado)}</b>
        {contada ? ' (lo que había más lo de hoy, menos gastos).' : ' (solo lo vendido hoy en efectivo: aún no has contado tu plata).'}
      </p>
      <div className="campo">
        <label htmlFor="cierre-contado">Efectivo que hay de verdad en la caja</label>
        <CampoNumero id="cierre-contado" miles placeholder="0" value={contado} disabled={cargando}
          onCambio={v => onCambio({ contado: v })} />
      </div>
      {!cargando && (
        <ContarBilletes id="cierre-billetes" onCambio={(t, d) => { onCambio({ contado: t ? String(t) : '' }); setDetalle(d) }} />
      )}
      {/* Sin la plata contada solo se conoce el efectivo de hoy: comparar contra eso confundiría */}
      {!sinContar && contada && (
        diferencia === 0
          ? <div className="nova-tip"><Personaje nombre="sofia" libre /><p className="ok-dinero">✓ Cuadró perfecto</p></div>
          : (
            <div className="nova-tip">
              <Personaje nombre="nova" libre />
              <p className={diferencia < 0 ? 'aviso' : 'mut'}>
                {(diferencia < 0 ? 'Faltan ' : 'Sobran ') + pesos(Math.abs(diferencia))}. Revisa si falta anotar un gasto o una venta.
              </p>
            </div>
          )
      )}
      <div className="campo">
        <label htmlFor="cierre-casa">Efectivo en la casa</label>
        <CampoNumero id="cierre-casa" miles placeholder="0" value={casa} disabled={cargando}
          onCambio={v => onCambio({ casa: v })} />
      </div>
      {!cargando && <ContarBilletes id="cierre-billetes-casa" onCambio={t => onCambio({ casa: t ? String(t) : '' })} />}
      <div className="campo">
        <label htmlFor="cierre-nequi">En Nequi</label>
        <CampoNumero id="cierre-nequi" miles placeholder="0" value={nequi} disabled={cargando}
          onCambio={v => onCambio({ nequi: v })} />
      </div>
      <div className="campo">
        <label htmlFor="cierre-nota">Nota (opcional)</label>
        <input id="cierre-nota" maxLength={120} value={nota} disabled={cargando}
          onChange={e => onCambio({ nota: e.target.value })} placeholder="Ej: dejé el corte con Dani" />
      </div>
      <button className="big primario" type="submit" disabled={sinContar || cargando}>
        {cargando ? 'Mirando si ya cerraste…' : sinContar ? 'Cuenta el efectivo primero' : 'Cerrar caja'}
      </button>
    </form>
  )
}

const LUGARES_GASTO: { valor: LugarPlata; texto: string }[] = [
  { valor: 'CAJA', texto: 'De la caja (efectivo)' },
  { valor: 'NEQUI', texto: 'De Nequi' },
  { valor: 'CASA', texto: 'De la casa' },
]

/**
 * Gasto del día: monto, categoría (las de la app, las propias que ya usó o una nueva) y de dónde salió la plata.
 * Va a la cola, así que sirve sin señal.
 */
function PanelGasto({ usadas, gastosMes, topes, onGuardar }: {
  usadas?: readonly string[] | null
  /** Lo gastado este mes por categoría y los topes: para decirle cómo va antes de guardar. */
  gastosMes: Record<string, number>
  topes: Topes
  /** `dia` solo si el gasto fue otro día ("2026-11-05"); sin él, es de ahora. */
  onGuardar: (categoria: CategoriaGasto, concepto: string, monto: number, lugar: LugarPlata, dia?: string) => void
}) {
  const hoy = diaBogota()
  const ayer = restarDias(hoy, 1)
  const [dia, setDia] = useState(hoy)
  const [otroDia, setOtroDia] = useState(false)
  // Los granizados compran por pedido; los demás pueden anotar aquí los materiales que ya van en el costo
  const conMateriales = usePerfil().rubro !== 'granizados'
  const [categoria, setCategoria] = useState<CategoriaGasto>(conMateriales ? COMPRA_MATERIAL : 'HIELO')
  const [nueva, setNueva] = useState<string | null>(null) // null = no está escribiendo una categoría propia
  const [lugar, setLugar] = useState<LugarPlata | null>(null) // se pregunta siempre: no hay respuesta por defecto
  const [monto, setMonto] = useState('')
  const [concepto, setConcepto] = useState('')
  const hecho = useRef(false) // un doble toque no puede meter dos gastos

  const n = Number(monto)
  const elegida = nueva === null ? categoria : categoriaEscrita(nueva)
  const falta = !n ? 'Escribe cuánto gastaste' : !elegida ? 'Escribe el nombre de la categoría' : !lugar ? 'Escoge de dónde salió la plata' : null
  const llevaMes = gastosMes[elegida] ?? 0
  const topeMes = topes[elegida] ?? 0
  const guardar = () => {
    if (hecho.current || falta || !lugar) return
    hecho.current = true
    onGuardar(elegida, concepto.trim(), n, lugar, dia === hoy ? undefined : dia)
  }

  return (
    <form onSubmit={e => { e.preventDefault(); guardar() }}>
      <h2>Registrar gasto</h2>
      <p>{conMateriales ? 'Materiales, arriendo, servicios, transporte…' : 'Lo que gastaste y no es producto: hielo, transporte, arriendo, servicios…'}</p>
      <div className="campo">
        <label htmlFor="gasto-monto">Monto</label>
        <CampoNumero id="gasto-monto" miles autoFocus placeholder="0" value={monto} onCambio={setMonto} />
      </div>
      <div className="campo">
        <label>¿En qué se fue?</label>
        <div className="chips izq" role="radiogroup" aria-label="Categoría del gasto">
          {categoriasParaElegir(usadas, conMateriales).map(c => (
            <button type="button" role="radio" aria-checked={nueva === null && categoria === c.valor} key={c.valor}
              className={nueva === null && categoria === c.valor ? 'on' : ''}
              onClick={() => { setCategoria(c.valor); setNueva(null) }}>{c.texto}</button>
          ))}
          <button type="button" role="radio" aria-checked={nueva !== null} className={nueva !== null ? 'on' : ''}
            onClick={() => setNueva(nueva ?? '')}>＋ Otra categoría</button>
        </div>
        {nueva !== null && (
          <>
            <input id="gasto-categoria" aria-label="Nombre de la categoría nueva" maxLength={MAX_CATEGORIA} autoFocus value={nueva}
              onChange={e => setNueva(e.target.value)} placeholder="Ej: Gasolina, Mantenimiento" />
            <small>Queda guardada: la próxima vez te aparece en la lista.</small>
          </>
        )}
      </div>
      {elegida === COMPRA_MATERIAL && (
        <p className="mut">Sale de tu plata, pero no baja la ganancia: ya se descuenta con el costo de cada venta. Si tus precios no tienen costo puesto, escoge «Insumos».</p>
      )}
      <div className="campo">
        <label>¿De dónde salió la plata?</label>
        <div className="chips izq" role="radiogroup" aria-label="De dónde salió la plata">
          {LUGARES_GASTO.map(l => (
            <button type="button" role="radio" aria-checked={lugar === l.valor} key={l.valor}
              className={lugar === l.valor ? 'on' : ''} onClick={() => setLugar(l.valor)}>{l.texto}</button>
          ))}
        </div>
      </div>
      <div className="campo">
        <label>¿Cuándo fue?</label>
        <div className="chips izq" role="radiogroup" aria-label="Cuándo fue el gasto">
          <button type="button" role="radio" aria-checked={!otroDia && dia === hoy} className={!otroDia && dia === hoy ? 'on' : ''}
            onClick={() => { setDia(hoy); setOtroDia(false) }}>Hoy</button>
          <button type="button" role="radio" aria-checked={!otroDia && dia === ayer} className={!otroDia && dia === ayer ? 'on' : ''}
            onClick={() => { setDia(ayer); setOtroDia(false) }}>Ayer</button>
          <button type="button" role="radio" aria-checked={otroDia} className={otroDia ? 'on' : ''}
            onClick={() => setOtroDia(true)}>Otro día</button>
        </div>
        {otroDia && (
          <input type="date" aria-label="Día del gasto" value={dia} min={restarDias(hoy, DIAS_ATRAS_GASTO)} max={hoy}
            onChange={e => { if (e.target.value && e.target.value <= hoy) setDia(e.target.value) }} />
        )}
        {dia !== hoy && <small>Cuenta para el {fechaCorta(dia)}: no le baja la ganancia a hoy.</small>}
      </div>
      {elegida && (llevaMes > 0 || topeMes > 0) && (
        <p className={topeMes > 0 && llevaMes + n > topeMes ? 'aviso' : 'mut'}>
          Este mes llevas {pesos(llevaMes)} en {CATEGORIA_TEXTO[elegida] ?? elegida}
          {topeMes > 0 && <> de {pesos(topeMes)}{llevaMes + n > topeMes ? ': con este te pasas del tope' : ''}</>}.
        </p>
      )}
      <div className="campo">
        <label htmlFor="gasto-concepto">Para qué (opcional)</label>
        <input id="gasto-concepto" maxLength={120} value={concepto}
          onChange={e => setConcepto(e.target.value)} placeholder="Ej: bolsas de hielo" />
      </div>
      <button className="big primario" type="submit" disabled={!!falta}>
        {falta ?? 'Guardar gasto de ' + pesos(n) + (dia !== hoy ? ' · ' + fechaCorta(dia) : '')}
      </button>
    </form>
  )
}
