import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Ayuda, type TemaAyuda } from './componentes/Ayuda'
import { Bienvenida, claveBienvenida } from './componentes/Bienvenida'
import { PrimerosPasos } from './componentes/PrimerosPasos'
import { Costos } from './componentes/Costos'
import { cajaPorEstrenar, conNombreDeCuenta, deCaja, leerPerfil, PerfilContexto, textoPerfil } from './perfil'
import { DIBUJOS_RUBRO, Icono } from './componentes/Icono'
import { NumeroAnimado } from './componentes/NumeroAnimado'
import { api, sesion } from './api'
import { adjuntarComprobante } from './comprobantes'
import { guardarSalida, leerSalida, productosEnCalle, tarifasEnCalle, type SalidaAbierta } from './calle'
import { SalidaCalle } from './componentes/SalidaCalle'
import { AvisoActualizacion } from './componentes/AvisoActualizacion'
import { AvisoSuscripcion } from './componentes/AvisoSuscripcion'
import { BarraLogros } from './componentes/BarraLogros'
import { BarraMeta } from './componentes/BarraMeta'
import { BarraPremios } from './componentes/BarraPremios'
import { GuiaTrabajador, guiaVista, marcarGuiaVista } from './componentes/GuiaTrabajador'
import { MetaDelDia } from './componentes/MetaDelDia'
import { PagoPreferido } from './componentes/PagoPreferido'
import { NOMBRE_PAGO } from './pagos'
import { TerminosTrabajo } from './componentes/TerminosTrabajo'
import { Confeti } from './componentes/Confeti'
import { PremioGordo } from './componentes/PremioGordo'
import { Marca } from './componentes/Marca'
import { Personaje } from './componentes/Personaje'
import { nivelAlcanzado } from './logros'
import { hitoNuevo } from './ritmo'
import { useToast, type AccionToast } from './componentes/Toast'
import { pesos, vibrar } from './formato'
import { sonidoLogro, sonidoVenta } from './sonido'
import { leerPromos, promosVigentes } from './promo'
import type { NotaTrabajador, Terminos } from './tipos'
import { useCaja, type EstadoSync } from './useCaja'
import { Ajustes } from './vistas/Ajustes'
import { Hoy } from './vistas/Hoy'
import { Inventario } from './vistas/Inventario'
import { aplicarPaleta } from './paleta'
import { HojaMovimiento } from './componentes/HojaMovimiento'
import { NovedadesHoja } from './componentes/Novedades'
import { AvisoNombreNeto } from './componentes/AvisoNombreNeto'
import { marcarNombreNetoVisto, nombreNetoVisto } from './nombreNeto'
import { marcarNovedadesVistas, novedadesSinVer, novedadesVistas, type Novedad } from './novedades'
import { Login } from './vistas/Login'
import { MiDia } from './vistas/MiDia'
import { Reportes } from './vistas/Reportes'
import { Vender } from './vistas/Vender'

type Vista = 'vender' | 'inventario' | 'hoy' | 'reportes' | 'ajustes'

export default function App() {
  const [conSesion, setConSesion] = useState(() => !!sesion.token)
  const { avisar, toast } = useToast()

  useEffect(() => {
    const alCambiar = () => setConSesion(!!sesion.token)
    window.addEventListener('gz:sesion', alCambiar)
    return () => window.removeEventListener('gz:sesion', alCambiar)
  }, [])

  return (
    <>
      {conSesion ? <Caja avisar={avisar} /> : <Login onEntrar={() => setConSesion(true)} />}
      {toast}
      <AvisoActualizacion />
    </>
  )
}

const TEXTO_SYNC: Record<EstadoSync, string> = { 'al-dia': 'al día', pendiente: 'pendientes', 'sin-senal': 'sin señal' }

function Caja({ avisar }: { avisar: (m: string, accion?: AccionToast) => void }) {
  const [vista, setVista] = useState<Vista>('vender')
  // Un trabajador solo ve Vender y su día (el servidor también se lo exige)
  const trabajador = sesion.esTrabajador
  const caja = useCaja(avisar)
  const { estado, cola, sync } = caja

  const irA = (v: Vista) => { setVista(v); window.scrollTo(0, 0) }
  const textoSync = cola.length ? `${cola.length} pendiente${cola.length > 1 ? 's' : ''}` : TEXTO_SYNC[sync]

  // Celebrar la meta una sola vez al día, y solo cuando se cruza por una venta de verdad
  const [celebrando, setCelebrando] = useState(false)
  const [gordoAbierto, setGordoAbierto] = useState(false)
  const totalAnterior = useRef<number | null>(null)

  useEffect(() => {
    if (!estado) return
    const antes = totalAnterior.current
    totalAnterior.current = estado.hoy.total
    const valor = estado.meta.valor
    if (antes === null || valor <= 0 || antes >= valor || estado.hoy.total < valor) return

    let ya: string | null = null
    try { ya = localStorage.getItem('gz_meta_celebrada') } catch { /* modo privado */ }
    if (ya === estado.dia) return
    try { localStorage.setItem('gz_meta_celebrada', estado.dia) } catch { /* modo privado */ }

    vibrar()
    sonidoLogro()
    let fin: number | undefined
    // En un timeout para no montar y pintar todo en la misma pasada de React
    const arranque = window.setTimeout(() => {
      setCelebrando(true)
      const hito = hitoNuevo(estado.meta.racha + 1)
      avisar(hito ? `@trofeo ${hito.nombre}: ${hito.dias} días de racha` : `@estrella ¡Meta cumplida! racha ${estado.meta.racha + 1}`)
      fin = window.setTimeout(() => setCelebrando(false), 2000)
    }, 0)
    return () => { window.clearTimeout(arranque); window.clearTimeout(fin) }
  }, [estado, avisar])

  // Un trabajador celebra al llegar a cada logro de su barra, una sola vez por logro y por día
  const metaEquipo = estado?.metaEquipo ?? null
  const nivelEquipo = metaEquipo ? nivelAlcanzado(metaEquipo) : 0
  const nivelAnterior = useRef<number | null>(null)
  const diaEquipo = estado?.dia
  useEffect(() => {
    if (!trabajador || !metaEquipo || !diaEquipo) { nivelAnterior.current = null; return }
    const antes = nivelAnterior.current
    nivelAnterior.current = nivelEquipo
    if (antes === null || nivelEquipo <= antes) return

    const clave = 'gz_logro_equipo'
    let ya = ''
    try { ya = localStorage.getItem(clave) ?? '' } catch { /* modo privado */ }
    if (ya === diaEquipo + ':' + nivelEquipo) return
    try { localStorage.setItem(clave, diaEquipo + ':' + nivelEquipo) } catch { /* modo privado */ }

    vibrar()
    sonidoLogro()
    const arranque = window.setTimeout(() => {
      setCelebrando(true)
      avisar(nivelEquipo === 1 ? '@estrella ¡A medio camino de la meta!'
        : nivelEquipo === 2 ? '@estrella ¡Meta cumplida!' + (metaEquipo.premio > 0 ? ' Ganaste ' + pesos(metaEquipo.premio) : '')
        : '@trofeo ¡Súper meta!')
      window.setTimeout(() => setCelebrando(false), 2000)
    }, 0)
    return () => window.clearTimeout(arranque)
  }, [trabajador, metaEquipo, nivelEquipo, diaEquipo, avisar])

  // Un trabajador celebra cada escalón de premio que alcanza, una sola vez por escalón y por día
  const premios = estado?.premios ?? null
  const escalonesAlcanzados = premios ? premios.escalones.filter(e => premios.vendidas >= e.granizados).length : 0
  const premioDelDia = premios?.premio ?? 0
  const escalonAnterior = useRef<number | null>(null)
  useEffect(() => {
    if (!trabajador || !diaEquipo) { escalonAnterior.current = null; return }
    const antes = escalonAnterior.current
    escalonAnterior.current = escalonesAlcanzados
    if (antes === null || escalonesAlcanzados <= antes) return

    const clave = 'gz_escalon'
    let ya = ''
    try { ya = localStorage.getItem(clave) ?? '' } catch { /* modo privado */ }
    if (ya === diaEquipo + ':' + escalonesAlcanzados) return
    try { localStorage.setItem(clave, diaEquipo + ':' + escalonesAlcanzados) } catch { /* modo privado */ }

    vibrar()
    sonidoLogro()
    const arranque = window.setTimeout(() => {
      setCelebrando(true)
      avisar('@trofeo ¡Ganaste ' + pesos(premioDelDia) + ' de premio!')
      window.setTimeout(() => setCelebrando(false), 2000)
    }, 0)
    return () => window.clearTimeout(arranque)
  }, [trabajador, escalonesAlcanzados, premioDelDia, diaEquipo, avisar])

  // Los términos del trabajo: tiene que aceptarlos para empezar, y otra vez si el dueño cambia tarifas o premios
  const [terminos, setTerminos] = useState<Terminos | null>(null)
  const cajero = trabajador && deCaja(leerPerfil(estado?.perfil))
  const conPerfil = !!estado
  useEffect(() => {
    // Un cajero no tiene comisiones que aceptar ni frecuencia de pago que escoger
    if (!trabajador || !conPerfil || cajero) return
    const traer = () => { api.terminos().then(setTerminos).catch(() => { /* sin señal: se sigue trabajando */ }) }
    traer()
    const alVolver = () => { if (document.visibilityState === 'visible') traer() }
    document.addEventListener('visibilitychange', alVolver)
    return () => document.removeEventListener('visibilitychange', alVolver)
  }, [trabajador, conPerfil, cajero])

  // La promo que corre hoy: viene del servidor, así el dueño la prende desde Ajustes y la venden todos
  // Plan de la calle: la salida en curso vive en este celular y, mientras dura, Vender cobra los precios de la calle
  const calle = estado?.calle ?? null
  const [salida, setSalidaVista] = useState<SalidaAbierta | null>(() => leerSalida())
  const actualizarSalida = useCallback((cambio: (s: SalidaAbierta | null) => SalidaAbierta | null) => {
    setSalidaVista(antes => { const nueva = cambio(antes); guardarSalida(nueva); return nueva })
  }, [])
  const productosVenta = useMemo(
    () => (estado ? productosEnCalle(estado.productos, calle, !!salida) : []),
    [estado, calle, salida])
  const tarifasVenta = tarifasEnCalle(premios?.tarifas ?? null, calle, !!salida)

  const textoPromo = estado?.promo
  const diaEstado = estado?.dia
  const promos = useMemo(
    () => (diaEstado ? promosVigentes(leerPromos(textoPromo), diaEstado) : []),
    [textoPromo, diaEstado])

  // Bienvenida: solo al dueño, una vez, y solo si su caja está recién estrenada
  const [bienvenidaVista, setBienvenidaVista] = useState(() => {
    try { return !!localStorage.getItem(claveBienvenida()) } catch { return false }
  })
  const bienvenida = !trabajador && !bienvenidaVista && !!estado && cajaPorEstrenar(estado, sesion.negocioId)
  // La calculadora de costos: se ofrece al terminar la bienvenida y desde «Primeros pasos»
  const [sacandoCostos, setSacandoCostos] = useState(false)
  // «Caja» ahora es «Neto+»: a quien ya la usaba se le cuenta una vez (animado), antes que cualquier otra novedad.
  // Una caja nueva no conoció el nombre viejo: se marca como vista al terminar la bienvenida. Un trabajador lo ve cuando termina su guía.
  const [nombreVisto, setNombreVisto] = useState(nombreNetoVisto)
  const verAvisoNombre = !nombreVisto && !!estado && !bienvenida && !sacandoCostos && (!trabajador || guiaVista(sesion.quien))
  const cerrarAvisoNombre = () => { marcarNombreNetoVisto(); setNombreVisto(true) }
  const textoPerfilServidor = estado?.perfil
  const nombreCuenta = sesion.nombreNegocio
  const perfil = useMemo(() => conNombreDeCuenta(leerPerfil(textoPerfilServidor), nombreCuenta), [textoPerfilServidor, nombreCuenta])
  // El dueño entra con su cuenta de Antigravity: el nombre de allá se guarda en el perfil para que también lo vean sus trabajadores
  const nombreSincronizado = useRef('')
  useEffect(() => {
    if (trabajador || !nombreCuenta || !textoPerfilServidor || nombreSincronizado.current === nombreCuenta) return
    if (leerPerfil(textoPerfilServidor).nombre === nombreCuenta) { nombreSincronizado.current = nombreCuenta; return }
    nombreSincronizado.current = nombreCuenta
    api.guardarConfig('PERFIL', textoPerfil(conNombreDeCuenta(leerPerfil(textoPerfilServidor), nombreCuenta))).catch(() => { nombreSincronizado.current = '' })
  }, [trabajador, nombreCuenta, textoPerfilServidor])
  // El color del negocio se aplica a toda la app; al salir de la sesión vuelve el rojo de la plataforma
  useEffect(() => {
    const raiz = document.documentElement
    if (perfil.color) raiz.dataset.color = perfil.color
    else delete raiz.dataset.color
    // Los colores propios (de la marca del negocio) mandan sobre los de la lista
    const quitarPaleta = aplicarPaleta(raiz, perfil)
    return () => { delete raiz.dataset.color; quitarPaleta() }
  }, [perfil.color, perfil.marca, perfil.fondo])
  const [ayuda, setAyuda] = useState(false)
  const [gastoAbierto, setGastoAbierto] = useState(false)

  // Lo que cambió en la caja: sale una vez por versión, cuando el dueño ya terminó lo que estaba haciendo al abrir
  const [novedades, setNovedades] = useState<Novedad[]>([])
  const novedadesPedidas = useRef(false)
  const listoParaNovedades = !trabajador && !!estado && !bienvenida && !sacandoCostos && !verAvisoNombre
  useEffect(() => {
    if (!listoParaNovedades || novedadesPedidas.current) return
    novedadesPedidas.current = true
    // Una caja nueva no necesita el historial: se anota que ya está al día
    const visto = novedadesVistas()
    if (visto === null && estado && cajaPorEstrenar(estado, sesion.negocioId)) { marcarNovedadesVistas(); return }
    const nuevas = novedadesSinVer(visto, perfil)
    if (!nuevas.length) { marcarNovedadesVistas(); return }
    const id = window.setTimeout(() => setNovedades(nuevas), 1200)
    return () => { window.clearTimeout(id); novedadesPedidas.current = false }
  }, [listoParaNovedades, estado, perfil])
  const cerrarNovedades = () => { marcarNovedadesVistas(); setNovedades([]) }

  // La guía con una venta de práctica: la primera vez que entra un trabajador a este celular (y cuando la pida en Mi día)
  // Las notas que le deja el dueño: se piden al entrar, al cambiar de pestaña y cada minuto (necesitan señal)
  const [notas, setNotas] = useState<NotaTrabajador[]>([])
  useEffect(() => {
    if (!trabajador) return
    let vivo = true
    const traer = () => api.misNotas().then(l => { if (vivo) setNotas(l) }).catch(() => { /* sin señal: quedan las de antes */ })
    void traer()
    const id = window.setInterval(() => void traer(), 60_000)
    return () => { vivo = false; window.clearInterval(id) }
  }, [trabajador, vista])
  const notasNuevas = notas.filter(n => !n.leidaEn)
  const leerNota = async (id: number) => {
    try {
      const leida = await api.leerNota(id)
      setNotas(l => l.map(n => (n.id === id ? leida : n)))
    } catch {
      avisar('@alerta No se pudo guardar, revisa la señal')
    }
  }

  const [guia, setGuia] = useState<'primera' | 'pedida' | null>(() => (trabajador && !guiaVista(sesion.quien) ? 'primera' : null))
  const cerrarGuia = () => { marcarGuiaVista(sesion.quien); setGuia(null); irA('vender') }
  // La primera vez espera a que haya aceptado los términos y escogido cada cuánto le pagan
  const guiaLista = guia === 'pedida' || (guia === 'primera' && (cajero ? true : !!terminos?.aceptadaEn && !!terminos.frecuenciaPago))

  let contenido: ReactNode
  if (!estado) {
    contenido = sync === 'sin-senal'
      ? <div className="vacio"><Personaje nombre="error" />La primera vez necesitas señal para cargar tu caja.</div>
      : <div className="esqueleto" aria-busy="true" aria-label="Cargando">
          <div className="esqueleto-grid">{Array.from({ length: 6 }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}</div>
        </div>
  } else if (vista === 'vender') {
    contenido = <>
      <SalidaCalle calle={calle} salida={salida} trabajador={trabajador && !cajero} avisar={avisar}
        onEmpezar={(lugar, ubic, prueba) => {
          const uid = caja.iniciarSalida(lugar, ubic, prueba)
          actualizarSalida(() => ({ clientUid: uid, lugar, inicio: Date.now(), prueba, ventas: [] }))
          avisar('@mapa Salida en ' + lugar + ' · ¡a vender!')
        }}
        onTerminar={(pasaje, incidentes, nota) => {
          if (salida) caja.terminarSalida(salida.clientUid, pasaje, incidentes, nota)
          actualizarSalida(() => null)
        }} />
      <Vender productos={productosVenta} porSabor={estado.hoy.propias ?? estado.hoy.porSabor} trabajador={trabajador} promos={promos}
      consumo={trabajador && premios ? { gratis: premios.gratis, consumidos: premios.consumidos ?? 0 } : null}
      tarifas={trabajador ? tarifasVenta : null}
      onGuardarMedios={trabajador ? undefined : async medios => {
        try {
          await api.guardarConfig('PERFIL', textoPerfil({ ...perfil, medios }))
          await caja.recargar()
          avisar('Medios de pago guardados')
        } catch (e) {
          avisar(e instanceof Error ? e.message : 'No se pudo guardar')
          throw e
        }
      }}
      onVender={(lineas, metodo, fiado, foto, medio, mesa) => {
      // Lo que se toma el trabajador no es una venta: no suena la fiesta
      if (metodo !== 'CONSUMO') sonidoVenta()
      // En una salida el total se manda siempre (el precio de la calle), así se ve bien aunque el celular aún no lo sepa
      const cobra = (l: (typeof lineas)[number]) => (metodo === 'REGALO' || metodo === 'CONSUMO' ? undefined : l.total ?? (salida && calle?.activo ? l.p.precio * l.cantidad : undefined))
      // Lo que se cobra junto es una sola compra: la misma hora exacta para sacar un solo recibo
      const ahora = Date.now()
      const uids = lineas.map(l => caja.vender(l.p, metodo, l.cantidad, cobra(l), fiado, l.efectivo, salida?.clientUid, medio, ahora, mesa))
      if (salida && metodo !== 'CONSUMO') {
        const nuevas = lineas.map((l, i) => ({ uid: uids[i], cantidad: l.cantidad, total: metodo === 'REGALO' ? 0 : cobra(l) ?? l.p.precio * l.cantidad }))
        actualizarSalida(s => s && { ...s, ventas: [...s.ventas, ...nuevas] })
      }
      if (foto) {
        adjuntarComprobante(uids, foto)
          .then(() => avisar('@clip Foto del comprobante guardada'))
          .catch(() => avisar('@alerta La venta quedó, pero no se pudo leer la foto. Agrégala en Mi día.'))
      }
      const detalle = lineas.map(l => (l.cantidad > 1 ? l.cantidad + ' ' : '') + l.p.nombre).join(' + ')
      avisar('✓ ' + detalle + ' · ' + (metodo === 'NEQUI' ? medio ?? 'Nequi' : metodo === 'MIXTO' ? 'Efectivo + Nequi' : metodo === 'REGALO' ? 'Regalo' : metodo === 'CONSUMO' ? 'Te lo tomas tú' : metodo === 'FIADO' ? 'Fiado a ' + (fiado?.cliente ?? '') : 'Efectivo'),
        { texto: 'Deshacer', alTocar: () => {
          uids.forEach(clientUid => void caja.deshacer({ clientUid }))
          actualizarSalida(s => s && { ...s, ventas: s.ventas.filter(v => !uids.includes(v.uid)) })
        } })
    }} />
    </>
  } else if (vista === 'inventario') {
    contenido = <Inventario productos={estado.productos} pedido={estado.pedido}
      onReponer={(p, cantidad) => { caja.reponer(p, cantidad); avisar('+' + cantidad + ' ' + p.nombre) }}
      onContar={(p, real) => { caja.contar(p, real); avisar('✓ ' + p.nombre + ' en ' + real) }}
      onContarTodo={(ps, reales) => { caja.contarTodo(ps, reales); avisar('✓ Conteo guardado') }}
      onMerma={(p, cantidad, motivo) => { caja.mermar(p, cantidad, motivo); avisar('−' + cantidad + ' ' + p.nombre) }}
      onLlego={(pedidoId, items, pagoLugar, bono) => {
        caja.llegoElPedido(pedidoId, items, pagoLugar, bono)
        avisar('✓ Llegada anotada · ' + items.reduce((a, l) => a + l.cantidad, 0) + ' unidades')
      }}
      onCancelar={caja.cancelarPedido}
      avisar={avisar} />
  } else if (vista === 'hoy' && trabajador) {
    contenido = <MiDia estado={estado} pago={terminos?.frecuenciaPago ?? null} onDeshacer={caja.deshacer} avisar={avisar}
      notas={notas} onNotaLeida={leerNota}
      onVerGuia={() => setGuia('pedida')}
      onElegirPago={async f => {
        try {
          setTerminos(await api.elegirPago(f))
          avisar('✓ Listo, te pagamos ' + NOMBRE_PAGO[f])
        } catch (e) {
          avisar('@alerta ' + (e instanceof Error ? e.message : 'No se pudo guardar'))
        }
      }} />
  } else if (vista === 'hoy') {
    contenido = <Hoy estado={estado} onDeshacer={caja.deshacer} onRecargar={caja.recargar}
      onLlego={(pedidoId, items, pagoLugar, bono) => {
        caja.llegoElPedido(pedidoId, items, pagoLugar, bono)
        avisar('✓ Llegada anotada · ' + items.reduce((a, l) => a + l.cantidad, 0) + ' unidades')
      }}
      onCancelar={caja.cancelarPedido}
      onAbrirGasto={() => setGastoAbierto(true)}
      onCerrarCaja={caja.cerrarCaja}
      avisar={avisar} />
  } else if (vista === 'reportes') {
    contenido = <Reportes avisar={avisar} hayCalle={!!estado.calle} />
  } else {
    contenido = <Ajustes avisar={avisar} onCambio={caja.recargar} hayCalle={!!estado.calle} />
  }

  if (trabajador && !cajero && terminos && !terminos.aceptadaEn) {
    return (
      <main style={{ padding: '0 16px' }}>
        <TerminosTrabajo terminos={terminos} onAceptar={async () => {
          try {
            setTerminos(await api.aceptarTerminos(terminos.version))
            avisar('✓ Listo, a vender')
          } catch (e) {
            avisar('@alerta ' + (e instanceof Error ? e.message : 'No se pudo guardar'))
            api.terminos().then(setTerminos).catch(() => { /* sin señal */ })
          }
        }} />
      </main>
    )
  }

  if (trabajador && !cajero && terminos && terminos.aceptadaEn && !terminos.frecuenciaPago) {
    return (
      <main style={{ padding: '0 16px' }}>
        <PagoPreferido actual={null} onElegir={async f => {
          try {
            setTerminos(await api.elegirPago(f))
          } catch (e) {
            avisar('@alerta ' + (e instanceof Error ? e.message : 'No se pudo guardar'))
          }
        }} />
      </main>
    )
  }

  const temaAyuda: TemaAyuda = trabajador && vista === 'hoy' ? 'dia' : vista

  return (
    <PerfilContexto.Provider value={perfil}>
      <header>
        <div className="hoy-mini">
          <NumeroAnimado valor={trabajador && premios ? Math.max(0, premios.comision + premios.premio - (premios.descuento ?? 0) - (premios.faltantes ?? 0)) : estado?.hoy.total ?? 0} formato={pesos} />
          <small>
            {trabajador && premios ? 'ganado hoy' : 'hoy'} · {estado?.hoy.unidades ?? 0} vendido{estado?.hoy.unidades === 1 ? '' : 's'}
          </small>
        </div>
        <div className="derecha">
          <div className="marca-fila">
            <Marca compacta />
            <button className="ayuda-boton" aria-label="Ayuda" onClick={() => setAyuda(true)}>?</button>
          </div>
          <div className="sync"><span className={'dot ' + sync} />{textoSync}</div>
        </div>
      </header>
      <AvisoSuscripcion equipoBloqueado={trabajador && caja.planVencido} />
      {estado && !trabajador && (
        <div className="meta-envoltorio">
          <BarraMeta total={estado.hoy.total} meta={estado.meta.valor} racha={estado.meta.racha} />
        </div>
      )}
      {estado && trabajador && metaEquipo && (
        <div className="meta-envoltorio">
          <BarraLogros meta={metaEquipo} />
        </div>
      )}
      {estado && trabajador && premios && premios.escalones.length > 0 && (
        <div className="meta-envoltorio">
          <BarraPremios premios={premios} compacta onGordo={() => setGordoAbierto(true)} />
        </div>
      )}
      {trabajador && vista === 'vender' && notasNuevas.length > 0 && (
        <div className="meta-envoltorio">
          <button type="button" className="nota-aviso" onClick={() => irA('hoy')}>
            <span><Icono nombre="recibo" /> <b>{notasNuevas.length === 1 ? 'Tienes una nota nueva' : 'Tienes ' + notasNuevas.length + ' notas nuevas'}</b> · {notasNuevas[0].texto}</span>
            <span aria-hidden="true">›</span>
          </button>
        </div>
      )}
      {estado && trabajador && premios && vista === 'vender' && (
        <div className="meta-envoltorio">
          <MetaDelDia premios={premios} dia={estado.dia} onMeta={async n => {
            try {
              await api.ponerMeta(n)
              await caja.recargar()
              avisar('@diana Tu meta de hoy: ' + n)
            } catch (e) {
              avisar('@alerta ' + (e instanceof Error ? e.message : 'No se pudo guardar, revisa la señal'))
            }
          }} />
        </div>
      )}
      <main data-vista={vista}><div className="vista" key={vista}>
        {estado && !trabajador && vista === 'vender' && <PrimerosPasos estado={estado} onIr={v => (v === 'costos' ? setSacandoCostos(true) : irA(v))} />}
        {contenido}
      </div></main>
      <Ayuda tema={temaAyuda} abierto={ayuda} onCerrar={() => setAyuda(false)} />
      {!trabajador && estado && <HojaMovimiento abierto={gastoAbierto} estado={estado} onGasto={caja.registrarGasto} onPlata={() => void caja.recargar()} avisar={avisar} onCerrar={() => setGastoAbierto(false)} />}
      {verAvisoNombre && <AvisoNombreNeto onCerrar={cerrarAvisoNombre} />}
      <NovedadesHoja abierto={novedades.length > 0} novedades={novedades} avisar={avisar} onCerrar={cerrarNovedades} />
      {bienvenida && <Bienvenida avisar={avisar} tieneProductos={!!estado && estado.productos.length > 0} onTerminar={(destino, costos) => { setBienvenidaVista(true); marcarNovedadesVistas(); marcarNombreNetoVisto(); setNombreVisto(true); caja.recargar(); if (destino === 'ajustes') irA('ajustes'); if (costos) setSacandoCostos(true) }} />}
      {sacandoCostos && !trabajador && <Costos avisar={avisar} onCerrar={() => setSacandoCostos(false)} onGuardado={caja.recargar} />}
      {trabajador && guiaLista && estado && (
        <GuiaTrabajador nombre={sesion.nombre} productos={estado.productos} premios={premios} onTerminar={cerrarGuia} />
      )}
      {trabajador && premios && estado && (
        <PremioGordo premios={premios} dia={estado.dia} abierto={gordoAbierto} onCerrar={() => setGordoAbierto(false)} />
      )}
      {celebrando && <><Confeti /><div className="logro-flotante"><Personaje nombre="sofia" libre /></div></>}
      <nav>
        <BotonNav activa={vista === 'vender'} onClick={() => irA('vender')} texto="Vender">
          {(perfil.rubro === 'granizados' ? ['M7 3h10l-1.5 18h-7z', 'M6 8h12'] : DIBUJOS_RUBRO[perfil.rubro]).map(d => <path key={d} d={d} />)}
        </BotonNav>
        {!trabajador && (
          <BotonNav activa={vista === 'inventario'} onClick={() => irA('inventario')} texto="Inventario">
            <path d="M12 5v14M5 12h14" />
          </BotonNav>
        )}
        {/* No es una pestaña: abre la hoja para anotar sin salir de donde está */}
        {!trabajador && (
          <button type="button" className="nav-gasto" aria-label="Anotar un gasto" onClick={() => setGastoAbierto(true)}>
            <span><Icono nombre="recibo" tam={18} /></span>
            Gasto
          </button>
        )}
        <BotonNav activa={vista === 'hoy'} onClick={() => irA('hoy')} texto={trabajador ? 'Mi día' : 'Hoy'}
          punto={trabajador ? notasNuevas.length : 0}>
          <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
        </BotonNav>
        {!trabajador && (
          <BotonNav activa={vista === 'reportes'} onClick={() => irA('reportes')} texto="Reportes">
            <path d="M4 20V4M4 20h16M8 16v-5M13 16V8M18 16v-9" />
          </BotonNav>
        )}
        {!trabajador && (
          <BotonNav activa={vista === 'ajustes'} onClick={() => irA('ajustes')} texto="Ajustes">
            <circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" />
          </BotonNav>
        )}
      </nav>
    </PerfilContexto.Provider>
  )
}

function BotonNav({ activa, onClick, texto, children, punto = 0 }: {
  activa: boolean
  onClick: () => void
  texto: string
  children: ReactNode
  /** Cuántas cosas nuevas tiene esa pestaña (un puntico con el número; 0 = nada). */
  punto?: number
}) {
  return (
    <button className={activa ? 'on' : ''} onClick={onClick} aria-label={punto > 0 ? texto + ', ' + punto + ' nuevas' : undefined}>
      {punto > 0 && <span className="nav-punto">{punto}</span>}
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">{children}</svg>
      {texto}
    </button>
  )
}
