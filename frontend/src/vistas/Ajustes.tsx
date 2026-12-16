import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { api, sesion, type ImportarResultado, type PasskeyInfo } from '../api'
import { CampoNumero } from '../componentes/CampoNumero'
import { Equipo } from '../componentes/Equipo'
import { PlanCalle } from '../componentes/PlanCalle'
import { TarifasEquipo } from '../componentes/TarifasEquipo'
import { Icono } from '../componentes/Icono'
import { PromoAjustes } from '../componentes/PromoAjustes'
import { IconoFaceId, type ModoFaceId } from '../componentes/IconoFaceId'
import { Sheet } from '../componentes/Sheet'
import { CampoFoto } from '../componentes/CampoFoto'
import { useFoto } from '../fotos'
import { CerrarSesiones, CodigoNegocio, ConsejosSeguridad } from '../componentes/SeguridadAjustes'
import { activarFaceId, esCancelacion, esErrorDeDominio, faceIdActivado, olvidarFaceId, soportaFaceId } from '../faceid'
import { BotonRecargar } from '../componentes/BotonRecargar'
import { ArranqueLimpio } from '../componentes/ArranqueLimpio'
import { InterruptorSonido } from '../componentes/InterruptorSonido'
import { aEntero, pesos } from '../formato'
import { useInstalarPWA } from '../instalarPwa'
import { ErrorReintento } from '../componentes/ErrorReintento'
import { PerfilAjustes } from '../componentes/PerfilAjustes'
import { ReciboAjustes } from '../componentes/ReciboAjustes'
import { PedidoPersonal } from '../componentes/PedidoPersonal'
import { SelectorMedios } from '../componentes/SelectorMedios'
import { usaPedido } from '../compra'
import { Monograma } from '../componentes/Monograma'
import { Costos } from '../componentes/Costos'
import { PanelNovedades } from '../componentes/Novedades'
import { novedadesSinVer, novedadesVistas } from '../novedades'
import { categoriasExistentes } from '../categorias'
import { ImpuestosAjustes } from '../componentes/ImpuestosAjustes'
import { TARIFAS_COMUNES, impuestoIncluido, leerImpuesto, nombreImpuesto, type ConfigImpuesto } from '../impuestos'
import { deCaja, deServicios, RUBROS, conPalabra, etiquetaTipo, nombreProveedor, palabra, usePalabras, usePerfil, palabraItem, textoPerfil, leerPerfil, conNombreDeCuenta, tiposVisibles, type Perfil } from '../perfil'
import { leerPromos, nombrePromo, promoVigente } from '../promo'
import type { DatosProducto, Param, Producto, Tipo } from '../tipos'

const PRECIO_POR_TIPO: Record<Tipo, number> = { NORMAL: 6000, CREMOSO: 7000, GRANDE: 10000, CERVEZA: 5000 }

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

/** Cómo se llama cada ajuste, qué tipo de dato es y en qué sección vive. */
type Clase = 'dinero' | 'entero' | 'telefono' | 'texto'
interface Meta { titulo: string; icono: string; clase: Clase; unidad?: string; apagable?: boolean; max?: number }

const META_PARAM: Record<string, Meta> = {
  META_DIARIA: { titulo: 'Meta diaria de ventas', icono: 'trofeo', clase: 'dinero', apagable: true },
  META_EQUIPO: { titulo: 'Meta por trabajador', icono: 'trofeo', clase: 'entero', unidad: 'granizados al día', apagable: true, max: 4 },
  PREMIO_EQUIPO: { titulo: 'Premio por cumplir la meta', icono: 'moneda', clase: 'dinero', apagable: true },
  COMISION_NORMAL: { titulo: 'Comisión por granizado Normal', icono: 'moneda', clase: 'dinero', apagable: true },
  COMISION_CREMOSO: { titulo: 'Comisión por granizado Cremoso', icono: 'moneda', clase: 'dinero', apagable: true },
  COMISION_GRANDE: { titulo: 'Comisión por granizado Grande', icono: 'moneda', clase: 'dinero', apagable: true },
  COMISION_CERVEZA: { titulo: 'Comisión por cerveza', icono: 'moneda', clase: 'dinero', apagable: true },
  COMISION_PROMO: { titulo: 'Comisión por granizado en promo', icono: 'ticket', clase: 'dinero', apagable: true },
  PREMIOS_ESCALONES: { titulo: 'Premios por escalón del día', icono: 'trofeo', clase: 'texto' },
  PREMIO_REBAJA_PROMO: { titulo: 'Rebaja de premios en días de promo', icono: 'ticket', clase: 'dinero', apagable: true },
  GRANIZADOS_GRATIS: { titulo: 'Granizados gratis por día', icono: 'vaso', clase: 'entero', unidad: 'granizado', max: 2 },
  COSTO_EMPAQUE: { titulo: 'Logo y pitillo por granizado', icono: 'vaso', clase: 'dinero', apagable: true },
  PROVEEDOR_WHATSAPP: { titulo: 'WhatsApp del proveedor', icono: 'celular', clase: 'telefono' },
  NOMBRE: { titulo: 'Tu nombre en el pedido', icono: 'cara', clase: 'texto' },
  DIAS_COBERTURA: { titulo: 'Días que debe alcanzar el pedido', icono: 'caja', clase: 'entero', unidad: 'días', max: 2 },
  DIAS_HISTORIAL: { titulo: 'Días de ventas que se miran', icono: 'reloj', clase: 'entero', unidad: 'días', max: 3 },
  PAGO_NEQUI: { titulo: 'Tu Nequi', icono: 'celular', clase: 'telefono' },
  PAGO_BREB: { titulo: 'Tu llave Bre-B', icono: 'billete', clase: 'texto' },
  PAGO_PRESENCIAL: { titulo: 'Pago en persona', icono: 'cara', clase: 'texto' },
}

const metaDe = (clave: string): Meta =>
  META_PARAM[clave] ?? { titulo: clave.replace(/_/g, ' ').toLowerCase(), icono: 'sliders', clase: 'texto' }

type SeccionId = 'recibo' | 'medios' | 'sabores' | 'impuestos' | 'metas' | 'pedido' | 'cobros' | 'promo' | 'equipo' | 'calle' | 'seguridad' | 'datos' | 'novedades'

const CLAVES: Record<'metas' | 'comisiones' | 'pedido' | 'cobros' | 'promo' | 'calle' | 'empaque', string[]> = {
  empaque: ['COSTO_EMPAQUE'],
  promo: ['PROMO'],
  calle: ['CALLE_ACTIVO', 'CALLE_PRECIO_NORMAL', 'CALLE_PRECIO_CREMOSO', 'CALLE_PRECIO_GRANDE', 'CALLE_PRECIO_CERVEZA', 'CALLE_COM_NORMAL', 'CALLE_COM_CREMOSO', 'CALLE_COM_GRANDE', 'CALLE_COM_CERVEZA', 'CALLE_COM_COMBO', 'CALLE_PASAJE', 'CALLE_PASAJE_DUENO', 'CALLE_MINIMO_PASAJE', 'CALLE_BUENO', 'CALLE_REGULAR'],
  metas: ['META_DIARIA', 'META_EQUIPO', 'PREMIO_EQUIPO'],
  comisiones: ['COMISION_NORMAL', 'COMISION_CREMOSO', 'COMISION_GRANDE', 'COMISION_CERVEZA', 'COMISION_PROMO', 'PREMIOS_ESCALONES', 'PREMIO_REBAJA_PROMO', 'GRANIZADOS_GRATIS'],
  pedido: ['NOMBRE', 'PROVEEDOR_WHATSAPP', 'DIAS_COBERTURA', 'DIAS_HISTORIAL'],
  cobros: ['PAGO_NEQUI', 'PAGO_BREB', 'PAGO_PRESENCIAL'],
}

/** Lo que se ve a la derecha de cada ajuste: plata con puntos, "Apagada" si es 0, unidad si la tiene. */
function valorBonito(c: Param): string {
  const m = metaDe(c.clave)
  const v = c.valor.trim()
  if (m.clase === 'dinero' || m.clase === 'entero') {
    const n = aEntero(v)
    if (m.apagable && n === 0) return 'Apagada'
    return m.clase === 'dinero' ? pesos(n) : n + (m.unidad ? ' ' + m.unidad.split(' ')[0] : '')
  }
  if (c.clave === 'PREMIOS_ESCALONES') return v ? v.split(',').length + ' escalones' : 'Apagados'
  return v || 'Sin configurar'
}

/** El nombre del ajuste en palabras de este negocio: el logo y el pitillo solo existen en granizados. */
function tituloAjuste(perfil: Perfil, clave: string): string {
  if (clave === 'COSTO_EMPAQUE' && perfil.rubro !== 'granizados') return 'Empaque por producto'
  return conPalabra(perfil, metaDe(clave).titulo)
}

interface Props {
  /** El negocio tiene plan de ventas en la calle. */
  hayCalle: boolean
  avisar: (m: string) => void
  onCambio: () => Promise<void>
}

type Panel = { tipo: 'producto'; producto: Producto | null } | { tipo: 'param'; param: Param } | { tipo: 'perfil' }
/** La calculadora de costos abierta: en general o ya en un producto. */
type Calculando = { productoId?: number } | null

/** Configuración de la caja, ordenada por temas. Necesita señal (no pasa por la cola). */
export function Ajustes({ avisar, onCambio, hayCalle }: Props) {
  const [productos, setProductos] = useState<Producto[] | null>(null)
  const [params, setParams] = useState<Param[]>([])
  const [error, setError] = useState(false)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [calculando, setCalculando] = useState<Calculando>(null)
  const [seccion, setSeccion] = useState<SeccionId | null>(null)

  const cargar = useCallback(() => Promise.all([api.productos(), api.config()]).then(
    ([ps, cs]) => { setProductos(ps); setParams(cs); setError(false) },
    () => setError(true)), [])

  useEffect(() => { void cargar() }, [cargar])

  const abrir = (s: SeccionId | null) => { setSeccion(s); window.scrollTo(0, 0) }

  const guardarPerfil = async (p: Perfil) => {
    try {
      await api.guardarConfig('PERFIL', textoPerfil(p))
      setPanel(null)
      avisar('✓ Guardado')
      await cargar()
      await onCambio()
    } catch (e) {
      avisar('@alerta ' + (e instanceof Error ? e.message : 'No se pudo guardar'))
    }
  }

  const guardarProducto = async (id: number | null, d: DatosProducto, foto?: string | null) => {
    try {
      const guardado = id ? await api.editarProducto(id, d) : await api.crearProducto(d)
      // La foto va aparte: si falla, el producto ya quedó y se le pone después
      let sinFoto = false
      if (foto !== undefined) {
        try { await (foto ? api.guardarFoto(guardado.id, foto) : api.quitarFoto(guardado.id)) } catch { sinFoto = true }
      }
      setPanel(null)
      avisar(sinFoto ? '@alerta Se guardó, pero la foto no subió. Intenta de nuevo.' : '✓ Guardado')
      await cargar()
      await onCambio()
    } catch (e) {
      avisar('@alerta ' + (e instanceof Error ? e.message : 'No se pudo guardar'))
    }
  }

  const guardarTarifas = async (cambios: Record<string, string>) => {
    try {
      for (const [clave, valor] of Object.entries(cambios)) await api.guardarConfig(clave, valor)
      avisar('✓ Guardado, vale para las ventas nuevas')
      await cargar()
      await onCambio()
    } catch (e) {
      avisar('@alerta ' + (e instanceof Error ? e.message : 'No se pudo guardar'))
    }
  }

  const eliminarProducto = async (p: Producto) => {
    try {
      const r = await api.eliminarProducto(p.id)
      setPanel(null)
      const cosa = palabraItem(leerPerfil(params.find(x => x.clave === 'PERFIL')?.valor))
      avisar(r.borrado ? `✓ ${mayuscula(cosa)} eliminado` : `✓ ${mayuscula(cosa)} oculto (tiene ventas, el historial se queda)`)
      await cargar()
      await onCambio()
    } catch (e) {
      avisar('@alerta ' + (e instanceof Error ? e.message : 'No se pudo eliminar'))
    }
  }

  const guardarParam = async (clave: string, valor: string) => {
    try {
      await api.guardarConfig(clave, valor)
      setPanel(null)
      avisar('✓ Guardado')
      await cargar()
      await onCambio()
    } catch (e) {
      avisar('@alerta ' + (e instanceof Error ? e.message : 'No se pudo guardar'))
    }
  }

  if (error) return <ErrorReintento mensaje="Ajustes necesita señal. Revisa tu conexión y vuelve a intentar." onReintentar={cargar} />
  if (!productos) return <div className="vacio">Cargando…</div>

  const param = (clave: string) => params.find(p => p.clave === clave)
  const filas = (claves: string[]) => claves.map(param).filter((p): p is Param => !!p)
  const conocidas = new Set(Object.values(CLAVES).flat())
  const otras = params.filter(p => !conocidas.has(p.clave))

  const promos = leerPromos(param('PROMO')?.valor)
  const promosHoy = promos.filter(p => promoVigente(p))
  const activos = productos.filter(p => p.activo).length
  const metaDiaria = aEntero(param('META_DIARIA')?.valor ?? '')
  const perfilActual = conNombreDeCuenta(leerPerfil(param('PERFIL')?.valor), sesion.nombreNegocio)
  const impuestoActual = leerImpuesto(params)

  const guardarImpuesto = async (cfg: ConfigImpuesto) => {
    try {
      await api.guardarConfig('IMPUESTO_TIPO', cfg.tipo)
      await api.guardarConfig('IMPUESTO_TARIFA', String(cfg.tipo === 'NINGUNO' ? 0 : cfg.tarifa))
      avisar('✓ Guardado, vale para las ventas nuevas')
      await cargar()
      await onCambio()
    } catch (e) {
      avisar('@alerta ' + (e instanceof Error ? e.message : 'No se pudo guardar'))
    }
  }

  const filaParam = (c: Param) => {
    const m = metaDe(c.clave)
    return (
      <div className="config-fila clic" key={c.clave} onClick={() => setPanel({ tipo: 'param', param: c })}>
        <span className="config-icono"><Icono nombre={m.icono} /></span>
        <div className="sabor-info"><b>{tituloAjuste(perfilActual, c.clave)}</b></div>
        <span className={'config-valor' + (/^(Apagad|Sin configurar)/.test(valorBonito(c)) ? ' off' : '')}>{conPalabra(perfilActual, valorBonito(c))}</span>
        <span className="chevron" aria-hidden="true">›</span>
      </div>
    )
  }

  let cuerpo: ReactNode
  let titulo = 'Ajustes'

  if (seccion === null) {
    const promoEstado = promosHoy.length ? { texto: 'Prendida', tono: 'ok' as const }
      : promos.some(p => p.activa && p.dias.length) ? { texto: 'Programada', tono: 'aviso' as const }
      : { texto: 'Apagada', tono: 'apagado' as const }
    const calleOn = param('CALLE_ACTIVO')?.valor === '1'
    const hayNovedades = novedadesSinVer(novedadesVistas(), perfilActual, 1).length > 0
    cuerpo = (
      <>
        <div className="aj-negocio">
          <Monograma perfil={perfilActual} grande />
          <div className="aj-negocio-texto">
            <h1>{perfilActual.nombre || 'Mi negocio'}</h1>
            <p>{RUBROS[perfilActual.rubro].titulo}{perfilActual.equipo ? ' · con equipo' : ' · yo solo'}</p>
          </div>
          <button type="button" className="aj-editar" onClick={() => setPanel({ tipo: 'perfil' })}>Editar</button>
        </div>
        <div className="aj-rejilla">
          <section className="aj-grupo">
            <h2>Mi negocio</h2>
            <p>Lo que vendes y cómo lo vendes.</p>
            <div className="aj-lista">
              <Entrada icono="vaso" titulo={mayuscula(palabraItem(perfilActual, true)) + ' y precios'} detalle={`${activos} en la caja`} onClick={() => abrir('sabores')} />
              <Entrada icono="moneda" titulo="Sacar mis costos" detalle="Cuánto te cuesta y a qué precio vender" onClick={() => setCalculando({})} />
              <Entrada icono="billete" titulo="Impuestos" detalle={impuestoActual.tipo === 'NINGUNO' ? 'Sin impuesto' : `${nombreImpuesto(impuestoActual.tipo)} ${impuestoActual.tarifa} %`} onClick={() => abrir('impuestos')} />
              <Entrada icono="ticket" titulo="Promoción" detalle={promosHoy.length > 2 ? promosHoy.length + ' prendidas hoy' : promosHoy.length ? promosHoy.map(p => nombrePromo(p, pesos)).join(' · ') : conPalabra(perfilActual, 'Descuentos por día o por sabor')} estado={promoEstado} onClick={() => abrir('promo')} />
              {hayCalle && (perfilActual.calle !== false || calleOn) && <Entrada icono="mapa" titulo="Plan de ventas en la calle" detalle="Precios y pasajes" estado={calleOn ? { texto: 'Prendido', tono: 'ok' } : { texto: 'Apagado', tono: 'apagado' }} onClick={() => abrir('calle')} />}
              <Entrada icono="trofeo" titulo="Metas y premios" detalle={metaDiaria ? 'Meta de hoy ' + pesos(metaDiaria) : 'Sin meta diaria'} onClick={() => abrir('metas')} />
              {perfilActual.equipo && <Entrada icono="cara" titulo="Equipo" detalle={deCaja(perfilActual) ? 'Cajeros, PIN y entregas' : 'Trabajadores, PIN y cargas'} onClick={() => abrir('equipo')} />}
            </div>
          </section>
          <div className="aj-columna">
            <section className="aj-grupo">
              <h2>Pedidos y cobros</h2>
              <p>Tu proveedor y dónde te pagan.</p>
              <div className="aj-lista">
                <Entrada icono="camion" titulo="Pedido al proveedor" detalle={usaPedido(perfilActual) ? 'Cómo y cada cuánto le compras' : 'No lo uso'} estado={usaPedido(perfilActual) ? undefined : { texto: 'Apagado', tono: 'apagado' }} onClick={() => abrir('pedido')} />
                <Entrada icono="recibo" titulo="Recibo para imprimir" detalle="NIT, dirección y mensaje del recibo" onClick={() => abrir('recibo')} />
                <Entrada icono="tarjeta" titulo="Medios de pago" detalle={perfilActual.medios?.length ? 'Nequi, efectivo y ' + perfilActual.medios.join(', ') : 'Nequi y efectivo; agrega más'} onClick={() => abrir('medios')} />
                {perfilActual.fiados && <Entrada icono="billete" titulo="Cobro de fiados" detalle="Dónde te pagan lo que te deben" onClick={() => abrir('cobros')} />}
              </div>
            </section>
            <section className="aj-grupo">
              <h2>Esta app</h2>
              <p>Seguridad, datos y preferencias.</p>
              <div className="aj-lista">
                <Entrada icono="candado" titulo="Seguridad" detalle="Face ID y sesiones" onClick={() => abrir('seguridad')} />
                <Entrada icono="campana" titulo="Novedades y sugerencias" detalle="Qué cambió y qué te gustaría que tuviera" estado={hayNovedades ? { texto: 'Nuevo', tono: 'ok' } : undefined} onClick={() => abrir('novedades')} />
                <Entrada icono="calendario" titulo="Datos y celular" detalle="Instalar la app e importar ventas" onClick={() => abrir('datos')} />
                <InterruptorSonido fila />
                <BotonRecargar fila />
                <ArranqueLimpio avisar={avisar} />
              </div>
            </section>
            <button type="button" className="aj-salir" onClick={() => sesion.cerrar()}>
              <Icono nombre="salir" /> Cerrar sesión
            </button>
          </div>
        </div>
      </>
    )
  } else if (seccion === 'sabores') {
    titulo = mayuscula(palabraItem(perfilActual, true)) + ' y precios'
    cuerpo = (
      <>
        <div className="list">
          {productos.map(p => (
            <div className={'sabor-fila clic' + (p.activo ? '' : ' inactivo')} key={p.id} onClick={() => setPanel({ tipo: 'producto', producto: p })}>
              <AvatarProducto p={p} />
              <div className="sabor-info">
                <div className="sabor-cabeza"><b>{p.nombre}</b><b>{pesos(p.precio)}</b></div>
                <div className="sabor-pie"><span className="mut">{p.categoria ? p.categoria + ' · ' : ''}{p.sinInventario ? (deServicios(perfilActual) ? 'servicio' : 'al momento') : 'mínimo ' + p.stockMinimo} · costo {pesos(p.costo)}{p.activo ? '' : ' · oculto'}</span></div>
              </div>
            </div>
          ))}
          {!productos.length && <p className="mut" style={{ padding: '12px 0' }}>Todavía no tienes {palabraItem(perfilActual, true)}.</p>}
        </div>
        {perfilActual.rubro === 'granizados'
          ? <p className="ayuda">El costo de cada sabor es lo que le pagas al proveedor. El logo y el pitillo se suman aparte a cada granizado vendido, para que la ganancia salga real.</p>
          : deServicios(perfilActual)
            ? <p className="ayuda">El costo de cada servicio son los materiales que gastas en él. Si no lo sabes, sácalo en Ajustes → Sacar mis costos. Si cada venta gasta además algo igual (toalla o kit desechable), ponlo aquí abajo.</p>
            : <p className="ayuda">El costo de cada {palabraItem(perfilActual)} es lo que te cuesta comprarlo o prepararlo. Si cada venta gasta algo más (vaso, bolsa, servilleta), ponlo aquí abajo y se suma al costo para que la ganancia salga real.</p>}
        <div className="list">{filas(CLAVES.empaque).map(filaParam)}</div>
        <div className="acciones">
          <button className="big primario" onClick={() => setPanel({ tipo: 'producto', producto: null })}>
            {perfilActual.rubro === 'granizados' ? 'Agregar sabor o tamaño' : 'Agregar ' + palabraItem(perfilActual)}
          </button>
        </div>
      </>
    )
  } else if (seccion === 'impuestos') {
    titulo = 'Impuestos'
    cuerpo = <ImpuestosAjustes actual={impuestoActual} rubro={perfilActual.rubro} onGuardar={guardarImpuesto} />
  } else if (seccion === 'metas') {
    titulo = 'Metas y premios'
    cuerpo = (
      <>
        <p className="ayuda">La meta diaria llena la barra de arriba y cuenta tu racha. La del equipo es por trabajador. Pon 0 para apagarlas.</p>
        <div className="list">{filas(deCaja(perfilActual) ? ['META_DIARIA'] : CLAVES.metas).map(filaParam)}</div>
      </>
    )
  } else if (seccion === 'pedido') {
    titulo = 'Pedido al proveedor'
    cuerpo = (
      <>
        <PedidoPersonal perfil={perfilActual} onGuardar={guardarPerfil} />
        {usaPedido(perfilActual) && (
          <>
            <p className="ayuda">Con esto la app arma el mensaje para pedirle a {nombreProveedor(perfilActual)}, según lo que vendes.</p>
            <div className="list">{filas([...CLAVES.pedido, ...otras.map(o => o.clave)]).map(filaParam)}</div>
          </>
        )}
      </>
    )
  } else if (seccion === 'recibo') {
    titulo = 'Recibo para imprimir'
    cuerpo = <ReciboAjustes perfil={perfilActual} onGuardar={guardarPerfil} />
  } else if (seccion === 'medios') {
    titulo = 'Medios de pago'
    cuerpo = (
      <SelectorMedios actuales={perfilActual.medios ?? []}
        onGuardar={async medios => { await guardarPerfil({ ...perfilActual, medios }) }} />
    )
  } else if (seccion === 'cobros') {
    titulo = 'Cobro de fiados'
    cuerpo = (
      <>
        <p className="ayuda">Esto le llega al cliente en el recordatorio, para que sepa dónde pagarte lo que debe.</p>
        <div className="list">{filas(CLAVES.cobros).map(filaParam)}</div>
      </>
    )
  } else if (seccion === 'promo') {
    titulo = 'Promoción'
    cuerpo = (
      <PromoAjustes valor={param('PROMO')?.valor ?? ''} avisar={avisar} productos={productos} params={params}
        onGuardar={async json => { await api.guardarConfig('PROMO', json); await cargar(); await onCambio() }} />
    )
  } else if (seccion === 'equipo') {
    titulo = 'Equipo'
    cuerpo = (
      <div className="equipo-vista">
        <CodigoNegocio />
        <Equipo productos={productos} avisar={avisar} />
        {!deCaja(perfilActual) && (
          <>
            <h2 className="eq-seccion">Pagos y premios</h2>
            <TarifasEquipo params={params} onGuardar={guardarTarifas} />
          </>
        )}
      </div>
    )
  } else if (seccion === 'calle') {
    titulo = 'Plan de la calle'
    cuerpo = <PlanCalle params={params} productos={productos} onGuardar={guardarTarifas} />
  } else if (seccion === 'novedades') {
    titulo = 'Novedades y sugerencias'
    cuerpo = <PanelNovedades avisar={avisar} />
  } else if (seccion === 'seguridad') {
    titulo = 'Seguridad'
    cuerpo = (
      <>
        <SeccionFaceId avisar={avisar} />
        <CerrarSesiones avisar={avisar} />
        <CodigoNegocio />
        <ConsejosSeguridad />
      </>
    )
  } else {
    titulo = 'Datos y celular'
    cuerpo = (
      <>
        <SeccionInstalar />
        <SeccionImportar avisar={avisar} />
      </>
    )
  }

  return (
    <section className="ajustes">
      {seccion !== null && (
        <div className="aj-sub">
          <div className="aj-ruta">
            <button type="button" className="atras" onClick={() => abrir(null)}><span aria-hidden="true">‹</span> Ajustes</button>
          </div>
          <h1>{titulo}</h1>
        </div>
      )}
      <div className={seccion === null ? '' : 'aj-contenido'}>{cuerpo}</div>

      {calculando && (
        <Costos productoId={calculando.productoId} avisar={avisar} onCerrar={() => setCalculando(null)}
          onGuardado={() => { void cargar(); void onCambio() }} />
      )}

      <Sheet abierto={!!panel} onCerrar={() => setPanel(null)}>
        {panel?.tipo === 'producto' && <FormProducto producto={panel.producto} perfil={perfilActual} impuesto={impuestoActual} categorias={categoriasExistentes(productos)} costoEmpaque={aEntero(param('COSTO_EMPAQUE')?.valor ?? '')} onGuardar={guardarProducto} onEliminar={eliminarProducto}
          onCalcular={id => { setPanel(null); setCalculando({ productoId: id }) }} />}
        {panel?.tipo === 'param' && <FormParam param={panel.param} onGuardar={guardarParam} />}
        {panel?.tipo === 'perfil' && <PerfilAjustes hayCalle={hayCalle} actual={perfilActual} onGuardar={guardarPerfil} />}
      </Sheet>
    </section>
  )
}

type Tono = 'ok' | 'aviso' | 'apagado'

function AvatarProducto({ p }: { p: Producto }) {
  const foto = useFoto(p.id, p.foto)
  if (foto) return <img className="pago-avatar con-foto" src={foto} alt="" />
  return <span className="pago-avatar"><Icono nombre="vaso" /></span>
}

function Entrada({ icono, titulo, detalle, estado, onClick }: {
  icono: string; titulo: string; detalle: string; estado?: { texto: string; tono: Tono }; onClick: () => void
}) {
  return (
    <button type="button" className="aj-fila clic" onClick={onClick}>
      <span className="config-icono"><Icono nombre={icono} /></span>
      <span className="menu-texto"><b>{titulo}</b><small>{detalle}</small></span>
      {estado && <span className={'aj-pill ' + estado.tono}>{estado.texto}</span>}
      <span className="chevron" aria-hidden="true">›</span>
    </button>
  )
}

function FormProducto({ producto, perfil, impuesto, categorias, costoEmpaque, onGuardar, onEliminar, onCalcular }: {
  producto: Producto | null
  perfil: Perfil
  /** El impuesto general del negocio: si cobra alguno, cada producto puede llevar uno distinto. */
  impuesto: ConfigImpuesto
  /** Las que ya usa el negocio: salen como sugerencia para no escribir la misma de dos formas. */
  categorias: string[]
  /** Logo y pitillo por granizado: se suman al costo al vender (no a la cerveza). */
  costoEmpaque: number
  onGuardar: (id: number | null, d: DatosProducto, foto?: string | null) => void
  onEliminar: (p: Producto) => void
  onCalcular: (productoId: number) => void
}) {
  const servicios = deServicios(perfil)
  const [confirmando, setConfirmando] = useState(false)
  const [sabor, setSabor] = useState(producto?.sabor ?? '')
  const [foto, setFoto] = useState<string | null | undefined>(undefined)
  const [tipo, setTipo] = useState<Tipo>(producto?.tipo ?? 'NORMAL')
  const [precio, setPrecio] = useState(String(producto?.precio ?? (perfil.rubro === 'granizados' ? PRECIO_POR_TIPO.NORMAL : '')))
  const [costo, setCosto] = useState(String(producto?.costo ?? 0))
  const [minimo, setMinimo] = useState(String(producto?.stockMinimo ?? 3))
  const [activo, setActivo] = useState(producto?.activo ?? true)
  const [alMomento, setAlMomento] = useState(producto?.sinInventario ?? servicios) // en un salón lo nuevo es un servicio
  const [categoria, setCategoria] = useState(producto?.categoria ?? '')
  // 'general' = el del negocio; si no, el porcentaje propio de este producto (0 = excluido)
  const [tarifaPropia, setTarifaPropia] = useState<string>(producto?.tarifaImpuesto == null ? 'general' : String(producto.tarifaImpuesto))
  const cosa = palabraItem(perfil)
  const unidad = perfil.rubro === 'granizados' ? 'vaso' : palabra(perfil)
  // Sin tamaños (crochet, tienda…) no se pregunta el tipo, salvo que este producto ya tenga uno
  const tipos = tiposVisibles(perfil, producto ? [producto] : [])

  const cambiarTipo = (t: Tipo) => {
    setTipo(t)
    // Los precios sugeridos son de granizados: en otro rubro cada quien pone el suyo
    if (!producto && perfil.rubro === 'granizados') setPrecio(String(PRECIO_POR_TIPO[t]))
  }

  const p = aEntero(precio)
  const c = aEntero(costo)
  const valido = sabor.trim().length > 0 && p > 0 // un precio vacío o en 0 no es un precio
  const tarifaEfectiva = impuesto.tipo === 'NINGUNO' ? 0 : tarifaPropia === 'general' ? impuesto.tarifa : Number(tarifaPropia)
  const elImpuesto = impuestoIncluido(p, tarifaEfectiva)
  const margen = p - c - (tipo === 'CERVEZA' ? 0 : costoEmpaque) - elImpuesto
  // Lo que ya está descontado de la ganancia, para decírselo
  const descuentos: string[] = []
  if (costoEmpaque > 0 && tipo !== 'CERVEZA') descuentos.push(perfil.rubro === 'granizados' ? 'logo y pitillo' : 'el empaque')
  if (elImpuesto > 0) descuentos.push('el impuesto de ' + pesos(elImpuesto))
  return (
    <form onSubmit={e => {
      e.preventDefault()
      if (valido) onGuardar(producto?.id ?? null, {
        sabor: sabor.trim(), tipo, precio: p, costo: c, stockMinimo: aEntero(minimo), activo, sinInventario: alMomento,
        categoria: categoria.trim(),
        // Sin impuesto en el negocio no se toca el que tuviera el producto
        tarifaImpuesto: impuesto.tipo === 'NINGUNO' ? undefined : tarifaPropia === 'general' ? -1 : Number(tarifaPropia),
      }, foto)
    }}>
      <h2>{producto ? 'Editar ' + cosa : 'Nuevo ' + cosa}</h2>
      <p>{producto ? (alMomento ? 'Aquí cambias el nombre, el precio y el costo.' : 'El stock se cambia desde Inventario.')
        : servicios && alMomento ? 'Ponle un nombre que reconozcas de una.'
        : perfil.rubro === 'granizados' ? 'Para un cremoso o grande de un sabor que ya existe, usa el mismo nombre.'
        : tipos.length > 1 ? 'Para otro tamaño del mismo producto, usa el mismo nombre y cambia el tipo.'
        : 'Ponle un nombre que reconozcas de una, con el color o la talla si tienes varias.'}</p>
      <div className="campo">
        <label htmlFor="sabor">{mayuscula(cosa)}</label>
        <input id="sabor" value={sabor} maxLength={80} onChange={e => setSabor(e.target.value)}
          placeholder={'Ej: ' + RUBROS[perfil.rubro].ejemplo} />
      </div>
      <CampoFoto producto={producto} nueva={foto} onCambio={setFoto} />
      <div className="campo">
        <label htmlFor="categoria">Categoría (opcional)</label>
        <input id="categoria" list="categorias-sugeridas" value={categoria} maxLength={30} onChange={e => setCategoria(e.target.value)}
          placeholder={'Ej: ' + (RUBROS[perfil.rubro].plantilla[0]?.categoria ?? 'Lo más vendido')} autoComplete="off" />
        <datalist id="categorias-sugeridas">{categorias.map(c => <option key={c} value={c} />)}</datalist>
        <small className="mut">Con categorías, Vender e Inventario se separan por ellas{tipos.length > 1 ? ' en vez de por tipo' : ''}.</small>
      </div>
      {tipos.length > 1 && (
        <div className="campo">
          <label htmlFor="tipo">Tamaño o tipo</label>
          <select id="tipo" value={tipo} onChange={e => cambiarTipo(e.target.value as Tipo)}>
            {tipos.map(t => <option key={t} value={t}>{etiquetaTipo(perfil, t)}</option>)}
          </select>
        </div>
      )}
      <div className="dos">
        <div className="campo">
          <label htmlFor="precio">Precio de venta</label>
          <CampoNumero id="precio" miles max={7} value={precio} onCambio={setPrecio} />
        </div>
        <div className="campo">
          <label htmlFor="costo">Costo</label>
          <CampoNumero id="costo" miles max={7} value={costo} onCambio={setCosto} descrito="nota-costo" />
          <small id="nota-costo" className="mut">{perfil.rubro === 'granizados' ? 'Lo que te cuesta comprarlo' : servicios && alMomento ? 'Los materiales que gastas en cada uno' : 'Lo que te cuesta comprarlo o hacerlo'}</small>
        </div>
      </div>
      {producto && perfil.rubro !== 'granizados' && (
        <button type="button" className="link" onClick={() => onCalcular(producto.id)}>¿No sabes cuánto? Sácalo aquí</button>
      )}
      {p > 0 && (
        <p className={margen < 0 ? 'aviso' : 'mut'} style={{ marginTop: -4 }}>
          {margen < 0 ? 'Ojo: vendes por debajo del costo (' + pesos(margen) + ' por ' + unidad + ')'
            : 'Ganas ' + pesos(margen) + ' por ' + unidad + (descuentos.length ? ' (ya sin ' + descuentos.join(' ni ') + ')' : '')}
        </p>
      )}
      {impuesto.tipo !== 'NINGUNO' && (
        <div className="campo">
          <label htmlFor="impuesto">Impuesto de este {cosa}</label>
          <select id="impuesto" value={tarifaPropia} onChange={e => setTarifaPropia(e.target.value)}>
            <option value="general">El de siempre ({impuesto.tarifa} %)</option>
            {TARIFAS_COMUNES.map(t => <option key={t} value={String(t)}>{t === 0 ? 'Excluido (0 %)' : t + ' %'}</option>)}
          </select>
          <small className="mut">El precio ya lo incluye: la app saca el impuesto de cada venta.</small>
        </div>
      )}
      <label className="check-fila">
        <input type="checkbox" checked={alMomento} onChange={e => setAlMomento(e.target.checked)} />
        <span>{servicios ? 'Es un servicio (no cuento inventario)' : 'Se prepara cuando lo piden (no cuento inventario)'}</span>
      </label>
      {!alMomento && (
        <div className="campo">
          <label htmlFor="minimo">Avisarme cuando queden</label>
          <CampoNumero id="minimo" max={3} value={minimo} onCambio={setMinimo} />
        </div>
      )}
      <label className="check-fila">
        <input type="checkbox" checked={activo} onChange={e => setActivo(e.target.checked)} />
        <span>Mostrar en la caja</span>
      </label>
      <button className="big primario" type="submit" disabled={!valido}>Guardar</button>
      {producto && (producto.stock <= 0 || producto.sinInventario) && (confirmando ? (
        <button className="big peligro" type="button" onClick={() => onEliminar(producto)}>Sí, quitar {producto.nombre}</button>
      ) : (
        <button className="big ghost" type="button" onClick={() => setConfirmando(true)}>Eliminar {cosa}</button>
      ))}
      {producto && producto.stock > 0 && !producto.sinInventario && <p className="mut">Para eliminarlo primero deja el stock en 0 desde Inventario.</p>}
    </form>
  )
}

/** Instalar la app en la pantalla de inicio. En Chrome/Android sale un prompt; en iPhone hay que explicarlo a mano. */
function SeccionInstalar() {
  const { modo, instalar } = useInstalarPWA()
  const [ayuda, setAyuda] = useState(false)

  if (modo === 'instalada') {
    return <div className="list"><div className="row"><span>✓ Ya está instalada en este celular</span></div></div>
  }
  if (modo === 'no-disponible') return null

  return (
    <>
      <div className="acciones" style={{ marginBottom: 14 }}>
        <button className="big ghost" style={{ justifyContent: 'center' }}
          onClick={() => modo === 'ios' ? setAyuda(true) : void instalar()}>
          <Icono nombre="instalar" /> Instalar en la pantalla de inicio
        </button>
      </div>

      <Sheet abierto={ayuda} onCerrar={() => setAyuda(false)}>
        <h2><Icono nombre="instalar" /> Instalar en el iPhone</h2>
        <p>Safari no deja abrir esto solo, pero son dos toques:</p>
        <div className="list">
          <div className="row"><span><Icono nombre="compartir" /> 1. Toca <b>Compartir</b> abajo en Safari</span></div>
          <div className="row"><span><Icono nombre="cuadrado" /> 2. Elige <b>Agregar a inicio</b></span></div>
        </div>
        <button className="big primario" onClick={() => setAyuda(false)}>Listo</button>
      </Sheet>
    </>
  )
}

/** Activar o quitar el Face ID. Cada celular registra su propia llave. */
function SeccionFaceId({ avisar }: { avisar: (m: string) => void }) {
  const [llaves, setLlaves] = useState<PasskeyInfo[]>([])
  const [soporta, setSoporta] = useState(false)
  const [modo, setModo] = useState<ModoFaceId>('quieto')

  const cargar = useCallback(() => api.passkeys().then(setLlaves, () => setLlaves([])), [])

  useEffect(() => {
    void cargar()
    void soportaFaceId().then(setSoporta)
  }, [cargar])

  const activar = async () => {
    setModo('escaneando')
    try {
      await activarFaceId()
      setModo('ok')
      avisar('✓ Face ID activado')
      await cargar()
    } catch (e) {
      setModo('quieto')
      if (esErrorDeDominio(e)) avisar('@alerta Este dominio no está habilitado para Face ID (revisa WEBAUTHN_RP_ID)')
      else if (!esCancelacion(e)) avisar('@alerta No se pudo activar Face ID')
    } finally {
      setTimeout(() => setModo('quieto'), 1200)
    }
  }

  const quitar = async (id: number) => {
    try {
      await api.borrarPasskey(id)
      const quedan = llaves.filter(l => l.id !== id)
      setLlaves(quedan)
      if (!quedan.length) olvidarFaceId()
      avisar('Face ID quitado')
    } catch {
      avisar('@alerta No se pudo quitar')
    }
  }

  return (
    <>
      <p className="ayuda">Entra a la caja con la cara en vez del PIN. Cada celular activa el suyo.</p>
      <div className="list">
        {llaves.length === 0 && <div className="row"><span className="mut">Todavía no está activado</span></div>}
        {llaves.map(l => (
          <div className="row" key={l.id}>
            <span>{l.nombre}<br /><small className="mut">
              {l.usadaEn ? 'usado ' + new Date(l.usadaEn).toLocaleDateString('es-CO') : 'activado ' + new Date(l.creadaEn).toLocaleDateString('es-CO')}
            </small></span>
            <button className="quitar" onClick={() => void quitar(l.id)}>Quitar</button>
          </div>
        ))}
      </div>
      {soporta && !faceIdActivado() && (
        <div className="acciones" style={{ marginBottom: 14 }}>
          <button className="big ghost faceid-fila" style={{ justifyContent: 'center' }} onClick={activar} disabled={modo === 'escaneando'}>
            <IconoFaceId modo={modo} tamano={28} /> Activar Face ID en este celular
          </button>
        </div>
      )}
    </>
  )
}

/** Sube un CSV de ventas de otro sistema. No toca el stock; el mismo archivo se puede resubir sin duplicar. */
function SeccionImportar({ avisar }: { avisar: (m: string) => void }) {
  const [cargando, setCargando] = useState(false)
  const [resultado, setResultado] = useState<ImportarResultado | null>(null)

  const subir = async (archivo: File) => {
    setCargando(true)
    setResultado(null)
    try {
      const texto = await archivo.text()
      const r = await api.importarVentas(texto)
      setResultado(r)
      avisar(r.importadas ? `✓ ${r.importadas} venta${r.importadas === 1 ? '' : 's'} importada${r.importadas === 1 ? '' : 's'}` : 'Nada nuevo para importar')
    } catch (e) {
      avisar('@alerta ' + (e instanceof Error ? e.message : 'No se pudo importar'))
    } finally {
      setCargando(false)
    }
  }

  return (
    <div className="list">
      <h3><Icono nombre="calendario" /> Importar ventas históricas</h3>
      <p className="mut" style={{ padding: '0 4px 10px' }}>
        Un CSV con columnas <b>fecha;producto;cantidad;precioUnitario</b> (fecha AAAA-MM-DD). No toca el stock y puedes
        resubir el mismo archivo sin que se dupliquen las ventas.
      </p>
      <label className="big ghost" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: cargando ? 'default' : 'pointer' }}>
        {cargando ? 'Importando…' : 'Elegir archivo CSV'}
        <input type="file" accept=".csv,text/csv" style={{ display: 'none' }} disabled={cargando}
          onChange={e => { const archivo = e.target.files?.[0]; e.target.value = ''; if (archivo) void subir(archivo) }} />
      </label>
      {resultado && (
        <div className="row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 4 }}>
          <span>✓ {resultado.importadas} importada{resultado.importadas === 1 ? '' : 's'}
            {resultado.repetidas > 0 ? ` · ${resultado.repetidas} ya estaba${resultado.repetidas === 1 ? '' : 'n'}` : ''}
          </span>
          {resultado.errores.length > 0 && (
            <span className="aviso">
              {resultado.errores.length} fila{resultado.errores.length === 1 ? '' : 's'} con problema:
              {resultado.errores.slice(0, 8).map(e => <small key={e.fila} style={{ display: 'block' }}>fila {e.fila}: {e.motivo}</small>)}
            </span>
          )}
        </div>
      )}
    </div>
  )
}

function FormParam({ param, onGuardar }: { param: Param; onGuardar: (clave: string, valor: string) => void }) {
  const t = usePalabras()
  const perfil = usePerfil()
  const m = metaDe(param.clave)
  // El logo y el pitillo son de los granizados: a los demás se les habla de empaque
  const empaque = param.clave === 'COSTO_EMPAQUE' && perfil.rubro !== 'granizados'
  const numerico = m.clase === 'dinero' || m.clase === 'entero'
  // Los números se editan como dígitos limpios; el texto, tal cual
  const [valor, setValor] = useState(numerico ? String(aEntero(param.valor)) : param.valor)
  const n = aEntero(valor)
  // Los días no pueden ser 0 (el servidor lo rechaza); las metas sí, es como apagarlas
  const valido = !numerico || m.apagable || n >= 1

  const campo = (() => {
    if (m.clase === 'dinero') return <CampoNumero id="param" miles max={10} autoFocus value={valor} onCambio={setValor} />
    if (m.clase === 'entero') return <CampoNumero id="param" max={m.max ?? 3} autoFocus value={valor} onCambio={setValor} />
    return (
      <input id="param" autoFocus value={valor} inputMode={m.clase === 'telefono' ? 'tel' : 'text'} maxLength={m.clase === 'telefono' ? 20 : 120}
        onChange={e => setValor(e.target.value)} />
    )
  })()

  return (
    <form onSubmit={e => {
      e.preventDefault()
      if (valido) onGuardar(param.clave, numerico ? String(n) : valor.trim())
    }}>
      <h2>{tituloAjuste(perfil, param.clave)}</h2>
      <p>{empaque ? 'Lo que gastas en cada venta además del producto: bolsa, caja, etiqueta. Se suma al costo para que la ganancia salga real.' : t(param.nota ?? '')}</p>
      <div className="campo">
        <label htmlFor="param">{m.unidad ? t(m.unidad) : m.clase === 'dinero' ? 'Pesos' : 'Valor'}</label>
        {campo}
        {m.clase === 'dinero' && n > 0 && <small>{pesos(n)}</small>}
        {m.apagable && n === 0 && numerico && <small>Está apagada. Pon un número para prenderla.</small>}
        {!valido && <small className="aviso">Tiene que ser mínimo 1</small>}
      </div>
      <button className="big primario" type="submit" disabled={!valido}>Guardar</button>
    </form>
  )
}
