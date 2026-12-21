import { useEffect, useRef, useState } from 'react'
import { api, sesion } from '../api'
import { aEntero, pesos } from '../formato'
import { SIN_IMPUESTO, TOPE_PESOS, nombreImpuesto, sugerirImpuesto, type ConfigImpuesto } from '../impuestos'
import { RUBROS, textoPerfil, type ColorId, type Rubro } from '../perfil'
import { mesasPorDefecto } from '../mesas'
import { SelectorColor } from './SelectorColor'
import { Personaje } from './Personaje'

/** Por negocio y con nombre propio: `gz_bienvenida` ya la usa la pantalla de entrada para su recorrido. */
export const claveBienvenida = () => 'gz_bienvenida_negocio:' + sesion.negocioId

type Destino = 'ajustes' | null
interface Props {
  avisar: (m: string) => void
  /** Si ya hay productos en la caja, no se ofrece crear los de ejemplo. */
  tieneProductos: boolean
  /** Se llama al terminar o saltar. `ajustes` = llevarlo a configurar su equipo; `costos` = ofrecerle sacar sus costos. */
  onTerminar: (destino: Destino, costos?: boolean) => void
}

const METAS = [100_000, 200_000, 300_000, 500_000]

type Lugar = 'local' | 'calle' | 'ambos'

/**
 * Primera vez del dueño: unas preguntas cortas sobre su negocio, y la caja se arma según lo que conteste (rubro,
 * equipo, fiados, si sale a la calle, qué impuesto lleva, productos de ejemplo con sus categorías).
 */
export function Bienvenida({ avisar, tieneProductos, onTerminar }: Props) {
  const pasos = tieneProductos ? (['negocio', 'opera', 'impuestos', 'meta'] as const) : (['negocio', 'opera', 'impuestos', 'productos', 'meta'] as const)
  const [paso, setPaso] = useState(0)
  const nombreDeCuenta = sesion.nombreNegocio
  const [nombre, setNombre] = useState(nombreDeCuenta)
  const [rubro, setRubro] = useState<Rubro | null>(null)
  const [color, setColor] = useState<ColorId>('rojo')
  const [equipo, setEquipo] = useState<boolean | null>(null)
  // Con equipo: ¿gana comisión por vender o son cajeros que reciben la plata?
  const [comision, setComision] = useState<boolean | null>(null)
  const [fiados, setFiados] = useState<boolean | null>(null)
  const [lugar, setLugar] = useState<Lugar | null>(null)
  // Opcional: sin contestar es que no atiende en mesas
  const [enMesas, setEnMesas] = useState(false)
  const [cuantasMesas, setCuantasMesas] = useState(6)
  // null = todavía no escoge: se le muestra (y se usa) lo que la ley sugiere para su rubro
  const [impuestoElegido, setImpuestoElegido] = useState<ConfigImpuesto | null>(null)
  const [elegidos, setElegidos] = useState<Set<number>>(new Set())
  const [alMomento, setAlMomento] = useState<Set<number>>(new Set())
  const [cantidad, setCantidad] = useState(10)
  const [meta, setMeta] = useState(0)
  const [whatsapp, setWhatsapp] = useState('')
  const [guardando, setGuardando] = useState(false)

  const actual = pasos[paso]
  const ultimo = paso === pasos.length - 1
  // Cada pregunta empieza arriba, aunque en la anterior hubiera que bajar
  const raiz = useRef<HTMLDivElement>(null)
  useEffect(() => { if (raiz.current) raiz.current.scrollTop = 0 }, [paso])
  const plantilla = rubro ? RUBROS[rubro].plantilla : []
  const servicios = !!rubro && RUBROS[rubro].servicios === true
  const sugerido = rubro ? sugerirImpuesto(rubro) : null
  const impuesto: ConfigImpuesto = impuestoElegido ?? (sugerido ? { tipo: sugerido.tipo, tarifa: sugerido.tarifa } : SIN_IMPUESTO)

  const marcarVista = () => { try { localStorage.setItem(claveBienvenida(), '1') } catch { /* sin storage: se verá otra vez */ } }
  const saltar = () => { marcarVista(); onTerminar(null) }

  const elegirRubro = (r: Rubro) => {
    setRubro(r)
    setElegidos(new Set(RUBROS[r].plantilla.map((_, i) => i)))
    setAlMomento(new Set(RUBROS[r].plantilla.flatMap((m, i) => (m.alMomento ? [i] : []))))
  }
  const cambiar = (s: Set<number>, i: number) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n }
  const alternar = (i: number) => setElegidos(s => cambiar(s, i))
  const seCuentan = [...elegidos].some(i => !alMomento.has(i))

  const puedeSeguir =
    actual === 'negocio' ? nombre.trim().length > 0 && rubro !== null
    : actual === 'opera' ? equipo !== null && (!equipo || comision !== null) && fiados !== null && lugar !== null
    : actual === 'meta' ? whatsapp.trim() === '' || aEntero(whatsapp) > 0
    : true

  const terminar = async () => {
    if (!rubro) return
    setGuardando(true)
    try {
      // El perfil va primero: es lo que hace que esta pantalla no vuelva a salir
      await api.guardarConfig('PERFIL', textoPerfil({ nombre, rubro, color, equipo: equipo === true, fiados: fiados === true, calle: lugar !== 'local',
        ...(equipo && comision === false ? { comision: false } : {}), ...(enMesas ? { mesas: mesasPorDefecto(cuantasMesas) } : {}) }))
      if (impuesto.tipo !== 'NINGUNO') {
        await api.guardarConfig('IMPUESTO_TIPO', impuesto.tipo)
        await api.guardarConfig('IMPUESTO_TARIFA', String(impuesto.tarifa))
      }
      if (!tieneProductos) {
        for (const i of [...elegidos].sort((a, b) => a - b)) {
          const m = plantilla[i]
          const sinInventario = alMomento.has(i)
          const p = await api.crearProducto({ sabor: m.sabor, tipo: m.tipo, precio: m.precio, stockMinimo: 2, categoria: m.categoria, sinInventario })
          if (cantidad > 0 && !sinInventario) await api.entrada({ clientUid: 'bienvenida-' + p.id, productoId: p.id, cantidad })
        }
      }
      // En un salón se paga por porcentaje: los bonos automáticos serían plata de más que nadie pidió
      if (servicios && equipo && comision) await api.guardarConfig('BONOS_AUTO', '0')
      if (meta > 0) await api.guardarConfig('META_DIARIA', String(meta))
      if (whatsapp.trim()) await api.guardarConfig('PROVEEDOR_WHATSAPP', whatsapp.trim())
      marcarVista()
      avisar('✓ Todo listo, a vender')
      // Los de granizados compran por pedido y ya saben su costo; a los demás se les pregunta si saben sacarlo
      onTerminar(equipo ? 'ajustes' : null, rubro !== 'granizados')
    } catch (e) {
      avisar('@alerta ' + (e instanceof Error ? e.message : 'No se pudo guardar'))
      setGuardando(false)
    }
  }

  return (
    <div className="bienvenida" ref={raiz} role="dialog" aria-modal="true" aria-label="Bienvenida">
      <div className="bienvenida-tope">
        <div className="bienvenida-puntos" aria-label={'Paso ' + (paso + 1) + ' de ' + pasos.length}>
          {pasos.map((_, i) => <i key={i} className={i <= paso ? 'on' : ''} />)}
        </div>
        <button className="link" onClick={saltar}>Saltar</button>
      </div>

      <div className="bienvenida-cuerpo" key={actual}>
        {actual === 'negocio' && <>
          <Personaje nombre="nova" />
          <h1>¡Hola! Armemos tu caja</h1>
          <p>Unas preguntas rápidas para dejar la app como la necesitas. Lo cambias después en Ajustes.</p>
          <input className="campo-bienvenida" maxLength={40} placeholder="¿Cómo se llama tu negocio?" autoComplete="off"
            value={nombre} readOnly={!!nombreDeCuenta} onChange={e => setNombre(e.target.value)} />
          <div className="opciones">
            {(Object.keys(RUBROS) as Rubro[]).map(r => (
              <button key={r} className={'opcion' + (rubro === r ? ' on' : '')} onClick={() => elegirRubro(r)}>
                <b>{RUBROS[r].titulo}</b><small>{RUBROS[r].detalle}</small>
              </button>
            ))}
          </div>
          <h2>Tu color</h2>
          <SelectorColor actual={color} onElegir={setColor} />
        </>}

        {actual === 'opera' && <>
          <Personaje nombre="lucia" />
          <h1>¿Cómo opera tu negocio?</h1>
          <h2>¿Vendes tú solo o con equipo?</h2>
          <div className="opciones cuadricula">
            <button className={'opcion' + (equipo === false ? ' on' : '')} onClick={() => setEquipo(false)}><b>Yo solo</b><small>Vendo en persona</small></button>
            <button className={'opcion' + (equipo === true ? ' on' : '')} onClick={() => setEquipo(true)}><b>Con equipo</b><small>Alguien más cobra o vende</small></button>
          </div>
          {equipo && <>
            <h2>¿Cómo trabaja tu equipo?</h2>
            <div className="opciones cuadricula">
              <button className={'opcion' + (comision === false ? ' on' : '')} onClick={() => setComision(false)}>
                <b>{servicios ? 'Sueldo fijo' : 'Atienden la caja'}</b><small>{servicios ? 'Atienden y cobran, sin comisión' : 'Reciben la plata y ven el inventario, sin comisión'}</small>
              </button>
              <button className={'opcion' + (comision === true ? ' on' : '')} onClick={() => setComision(true)}>
                <b>{servicios ? 'Por porcentaje' : 'Ganan comisión'}</b><small>{servicios ? 'Ganan una parte de cada servicio' : 'Sacan su mercancía y ganan por venta'}</small>
              </button>
            </div>
          </>}
          <h2>¿Les fías a tus clientes?</h2>
          <div className="opciones cuadricula">
            <button className={'opcion' + (fiados === false ? ' on' : '')} onClick={() => setFiados(false)}><b>No</b><small>Todo se paga al momento</small></button>
            <button className={'opcion' + (fiados === true ? ' on' : '')} onClick={() => setFiados(true)}><b>Sí</b><small>Llevo quién me debe</small></button>
          </div>
          <h2>¿Dónde vendes?</h2>
          <div className="opciones cuadricula">
            <button className={'opcion' + (lugar === 'local' ? ' on' : '')} onClick={() => setLugar('local')}><b>En un local</b><small>Tengo sede fija</small></button>
            <button className={'opcion' + (lugar === 'calle' ? ' on' : '')} onClick={() => setLugar('calle')}><b>En la calle</b><small>Voy donde está la gente</small></button>
            <button className={'opcion' + (lugar === 'ambos' ? ' on' : '')} onClick={() => setLugar('ambos')}><b>En los dos</b><small>Local y calle</small></button>
          </div>
          <h2>¿Atiendes en mesas?</h2>
          <div className="opciones cuadricula">
            <button className={'opcion' + (!enMesas ? ' on' : '')} onClick={() => setEnMesas(false)}><b>No</b><small>Vendo sin mesas</small></button>
            <button className={'opcion' + (enMesas ? ' on' : '')} onClick={() => setEnMesas(true)}><b>Sí</b><small>Veo cuánto deja cada mesa</small></button>
          </div>
          {enMesas && <>
            <p>¿Cuántas mesas tienes? Después les pones nombre en Ajustes.</p>
            <div className="qty compacta">
              <button aria-label="Menos mesas" onClick={() => setCuantasMesas(n => Math.max(1, n - 1))}>−</button>
              <span>{cuantasMesas}</span>
              <button aria-label="Más mesas" onClick={() => setCuantasMesas(n => Math.min(40, n + 1))}>+</button>
            </div>
          </>}
        </>}

        {actual === 'impuestos' && <>
          <Personaje nombre="nova" />
          <h1>¿Tus precios llevan impuesto?</h1>
          <p>Si cobras IVA o impuesto al consumo, la app lo saca de cada venta para que sepas cuánto le debes a la DIAN y no lo cuentes como ganancia.</p>
          {sugerido && <p className="mut">{sugerido.razon}</p>}
          <div className="opciones">
            <button className={'opcion' + (impuesto.tipo === 'NINGUNO' ? ' on' : '')} onClick={() => setImpuestoElegido(SIN_IMPUESTO)}>
              <b>No cobro impuestos</b><small>Soy pequeño o no sé todavía: lo cambias después en Ajustes</small>
            </button>
            <button className={'opcion' + (impuesto.tipo === 'CONSUMO' ? ' on' : '')} onClick={() => setImpuestoElegido({ tipo: 'CONSUMO', tarifa: 8 })}>
              <b>Impuesto al consumo (8 %)</b><small>Restaurantes, cafeterías y panaderías</small>
            </button>
            <button className={'opcion' + (impuesto.tipo === 'IVA' ? ' on' : '')} onClick={() => setImpuestoElegido({ tipo: 'IVA', tarifa: 19 })}>
              <b>IVA (19 %)</b><small>La mayoría de los productos</small>
            </button>
          </div>
          <p className="mut">
            Normalmente no cobra impuesto quien el año pasado vendió menos de {pesos(TOPE_PESOS)}. Es una guía, no asesoría:
            confírmalo con tu contador{impuesto.tipo !== 'NINGUNO' ? ` (quedaría ${nombreImpuesto(impuesto.tipo)} al ${impuesto.tarifa} %)` : ''}.
            Esta caja no emite facturas.
          </p>
        </>}

        {actual === 'productos' && <>
          <Personaje nombre="sofia" />
          <h1>Tus primeros {servicios ? 'servicios' : 'productos'}</h1>
          {plantilla.length > 0 ? <>
            <p>{servicios
              ? 'Escoge los que ofreces (los precios los ajustas después en Ajustes). Si también vendes productos, los agregas ahí.'
              : 'Escoge los que vendes (los precios los ajustas después en Ajustes). Marca si cada uno lo tienes contado o lo preparas cuando lo piden.'}</p>
            <div className="opciones">
              {plantilla.map((m, i) => (
                <div key={i} className="opcion-producto">
                  <button className={'opcion fila' + (elegidos.has(i) ? ' on' : '')} onClick={() => alternar(i)} aria-pressed={elegidos.has(i)}>
                    <span><b>{m.sabor}</b><small>{m.categoria ?? (rubro ? RUBROS[rubro].etiquetas[m.tipo] : '')}</small></span>
                    <span className="opcion-precio">{pesos(m.precio)}</span>
                  </button>
                  {elegidos.has(i) && !servicios && (
                    <div className="chips">
                      <button className={!alMomento.has(i) ? 'on' : ''} onClick={() => alMomento.has(i) && setAlMomento(s => cambiar(s, i))}>Lo tengo contado</button>
                      <button className={alMomento.has(i) ? 'on' : ''} onClick={() => !alMomento.has(i) && setAlMomento(s => cambiar(s, i))}>Se prepara al momento</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            {seCuentan && <>
              <p>¿Con cuántos arrancas de cada uno de los contados?</p>
              <div className="qty compacta">
                <button aria-label="Menos" onClick={() => setCantidad(c => Math.max(0, c - 5))}>−</button>
                <span>{cantidad}</span>
                <button aria-label="Más" onClick={() => setCantidad(c => Math.min(500, c + 5))}>+</button>
              </div>
            </>}
          </> : <p>Después de esto agrega tus productos en <b>Ajustes → {rubro && RUBROS[rubro].item === 'sabor' ? 'Sabores' : 'Productos'} y precios</b>. Toma un minuto: nombre, precio y listo.</p>}
        </>}

        {actual === 'meta' && <>
          <Personaje nombre="sofia" />
          <h1>¿Cuánto quieres vender al día?</h1>
          <p>Te mostramos una barra de progreso y tu racha de días cumpliendo la meta. Puedes dejarla sin meta.</p>
          <div className="opciones cuadricula">
            {METAS.map(m => (
              <button key={m} className={'opcion' + (meta === m ? ' on' : '')} onClick={() => setMeta(m)}><b>{pesos(m)}</b></button>
            ))}
            <button className={'opcion' + (meta === 0 ? ' on' : '')} onClick={() => setMeta(0)}><b>Sin meta</b></button>
          </div>
          <h2>¿Tienes proveedor? (opcional)</h2>
          <input className="campo-bienvenida" inputMode="numeric" placeholder="Su WhatsApp con indicativo, ej: 573001234567"
            value={whatsapp} onChange={e => setWhatsapp(e.target.value.replace(/[^\d+\s]/g, ''))} />
          <ul className="bienvenida-lista">
            <li>Nequi, efectivo, mitad y mitad y regalos ya vienen listos.</li>
            <li>Sin señal sigues vendiendo: todo se sube solo cuando vuelve.</li>
          </ul>
        </>}
      </div>

      <div className="bienvenida-pie">
        {paso > 0 && <button className="big ghost" onClick={() => setPaso(paso - 1)}>Atrás</button>}
        {!ultimo
          ? <button className="big primario" disabled={!puedeSeguir} onClick={() => setPaso(paso + 1)}>Siguiente</button>
          : <button className="big primario" disabled={guardando || !puedeSeguir} onClick={terminar}>
              {guardando ? 'Preparando tu caja…' : equipo ? 'Listo, configurar equipo' : 'Listo, a vender'}
            </button>}
      </div>
    </div>
  )
}
