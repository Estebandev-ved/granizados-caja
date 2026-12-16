import { useEffect, useRef, useState } from 'react'
import { diaBogota } from '../estadoLocal'
import { pesos, vibrar } from '../formato'
import { leerRecientes, lugarDe, montosDe, ordenarPorUso, recordarGasto } from '../gastos'
import { usePerfil } from '../perfil'
import {
  CATEGORIA_TEXTO, COMPRA_MATERIAL, DIAS_ATRAS_GASTO, LUGAR_GASTO, MAX_CATEGORIA,
  categoriaEscrita, categoriasParaElegir, fechaCorta, mediodiaDe, restarDias,
} from '../reportes'
import type { CategoriaGasto, Estado, LugarPlata } from '../tipos'
import { avanceDe, avisoAlGastar, leerTopes, type Topes } from '../topes'
import { Icono } from './Icono'
import { Sheet } from './Sheet'

const LUGARES: { valor: LugarPlata; texto: string; icono: string }[] = [
  { valor: 'CAJA', texto: 'Caja', icono: 'billete' },
  { valor: 'NEQUI', texto: 'Nequi', icono: 'celular' },
  { valor: 'CASA', texto: 'Casa', icono: 'casa' },
]

/** El dibujo de cada categoría; las propias del negocio llevan la etiqueta. */
const ICONO_CATEGORIA: Record<string, string> = {
  HIELO: 'hielo', TRANSPORTE: 'camion', EMPAQUE: 'caja', INSUMOS: 'vaso', TRABAJADORES: 'equipo',
  ARRIENDO: 'casa', SERVICIOS: 'idea', PUBLICIDAD: 'megafono', OTRO: 'etiqueta', COMPRA_MATERIAL: 'caja',
}

const MAX_DIGITOS = 9
const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'borrar']

interface Props {
  abierto: boolean
  estado: Estado
  onGasto: (categoria: CategoriaGasto, concepto: string, monto: number, lugar: LugarPlata, cuando?: number) => void
  avisar: (m: string) => void
  onCerrar: () => void
}

/** Anotar un gasto desde cualquier pantalla: la hoja sube con un toque en el recibo de arriba. */
export function HojaGasto({ abierto, estado, onGasto, avisar, onCerrar }: Props) {
  return (
    <Sheet abierto={abierto} onCerrar={onCerrar}>
      <PanelGasto usadas={estado.categoriasGasto} gastosMes={estado.gastosMes ?? {}} topes={leerTopes(estado.topesGasto)}
        onGuardar={(categoria, concepto, monto, lugar, dia) => {
          onCerrar()
          vibrar()
          onGasto(categoria, concepto, monto, lugar, dia ? mediodiaDe(dia) : undefined)
          recordarGasto({ categoria, monto, lugar, concepto })
          // Si el gasto es de este mes y con él la categoría llega a su tope, se avisa en vez del "anotado"
          const delMes = !dia || dia.slice(0, 7) === diaBogota().slice(0, 7)
          const tope = leerTopes(estado.topesGasto)[categoria] ?? 0
          const aviso = delMes ? avisoAlGastar(avanceDe(categoria, estado.gastosMes?.[categoria] ?? 0, tope), monto) : null
          avisar(aviso ?? 'Gasto de ' + pesos(monto) + ' anotado' + (dia ? ' para el ' + fechaCorta(dia) : '') + ' · ' + LUGAR_GASTO[lugar].replace(/^D/, 'd'))
        }} />
    </Sheet>
  )
}

/**
 * Como una app de movimientos: el monto grande arriba con su teclado, la categoría en cuadrícula con su dibujo y de
 * dónde salió la plata en un selector. La categoría y el origen se acuerdan de la última vez, los gastos de antes se
 * repiten con un toque, y la fecha y la nota solo salen si las pides. Va a la cola: sirve sin señal.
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
  // Los granizados compran por pedido; los demás pueden anotar aquí los materiales que ya van en el costo
  const conMateriales = usePerfil().rubro !== 'granizados'
  const [recientes] = useState(leerRecientes)
  const lista = ordenarPorUso(categoriasParaElegir(usadas, conMateriales), recientes)
  const [categoria, setCategoria] = useState<CategoriaGasto>(recientes[0]?.categoria && lista.some(c => c.valor === recientes[0].categoria) ? recientes[0].categoria : lista[0].valor)
  const [nueva, setNueva] = useState<string | null>(null) // null = no está escribiendo una categoría propia
  const [lugar, setLugar] = useState<LugarPlata | null>(() => lugarDe(recientes, categoria))
  const lugarTocado = useRef(false)
  const [monto, setMonto] = useState('')
  const [concepto, setConcepto] = useState('')
  const [verNota, setVerNota] = useState(false)
  const [dia, setDia] = useState(hoy)
  const [verFecha, setVerFecha] = useState(false)
  const [otroDia, setOtroDia] = useState(false)
  const hecho = useRef(false) // un doble toque no puede meter dos gastos

  const n = Number(monto)
  const elegida = nueva === null ? categoria : categoriaEscrita(nueva)
  const falta = !n ? 'Escribe cuánto gastaste' : !elegida ? 'Escribe el nombre de la categoría' : !lugar ? 'Escoge de dónde salió la plata' : null
  const llevaMes = gastosMes[elegida] ?? 0
  const topeMes = topes[elegida] ?? 0
  const montos = montosDe(recientes, elegida).filter(m => m !== n)

  const teclear = (t: string) => setMonto(m => {
    if (t === 'borrar') return m.slice(0, -1)
    if (!m && (t === '0' || t === '000')) return m
    return (m + t).slice(0, MAX_DIGITOS)
  })
  // En un computador el monto también se escribe con el teclado (si no está escribiendo en otro campo)
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.tagName === 'BUTTON')) return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (/^[0-9]$/.test(e.key)) teclear(e.key)
      else if (e.key === 'Backspace') teclear('borrar')
    }
    window.addEventListener('keydown', alTeclear)
    return () => window.removeEventListener('keydown', alTeclear)
  }, [])

  const escogerCategoria = (c: CategoriaGasto) => {
    setCategoria(c)
    setNueva(null)
    const l = lugarDe(recientes, c)
    if (l && !lugarTocado.current) setLugar(l)
  }
  const repetir = (r: (typeof recientes)[number]) => {
    if (lista.some(c => c.valor === r.categoria)) { setCategoria(r.categoria); setNueva(null) } else setNueva(r.categoria)
    setMonto(String(r.monto))
    setLugar(r.lugar)
    lugarTocado.current = true
    setConcepto(r.concepto)
    setVerNota(!!r.concepto)
  }
  const guardar = () => {
    if (hecho.current || falta || !lugar) return
    hecho.current = true
    onGuardar(elegida, concepto.trim(), n, lugar, dia === hoy ? undefined : dia)
  }

  return (
    <form className="gasto-form" onSubmit={e => { e.preventDefault(); guardar() }}>
      <div className="gasto-cabeza">
        <h2>Anotar gasto</h2>
        <button type="button" className={'gasto-fecha' + (dia !== hoy ? ' otra' : '')} aria-expanded={verFecha} onClick={() => setVerFecha(v => !v)}>
          <Icono nombre="calendario" tam={14} /> {dia === hoy ? 'Hoy' : dia === ayer ? 'Ayer' : fechaCorta(dia)}
        </button>
      </div>
      {verFecha && (
        <div className="gasto-fechas">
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
      )}

      <div className={'gasto-monto' + (n ? '' : ' vacio')} role="status" aria-label="Monto del gasto">
        <span className="gasto-signo">$</span>
        <b>{n ? pesos(n).replace(/^\$\s?/, '') : '0'}</b>
      </div>
      {elegida && (llevaMes > 0 || topeMes > 0) ? (
        <p className={'gasto-linea ' + (topeMes > 0 && llevaMes + n > topeMes ? 'aviso' : 'mut')}>
          Este mes llevas {pesos(llevaMes)} en {CATEGORIA_TEXTO[elegida] ?? elegida}
          {topeMes > 0 && <> de {pesos(topeMes)}{llevaMes + n > topeMes ? ': con este te pasas' : ''}</>}
        </p>
      ) : <p className="gasto-linea mut">Escribe cuánto gastaste</p>}

      {(recientes.length > 0 || montos.length > 0) && (
        <div className="gasto-atajos" aria-label="Atajos">
          {recientes.slice(0, 4).map(r => (
            <button type="button" key={r.categoria + r.monto + r.lugar + r.concepto} onClick={() => repetir(r)}>
              <Icono nombre="refrescar" tam={13} /> {CATEGORIA_TEXTO[r.categoria] ?? r.categoria} {pesos(r.monto)}
            </button>
          ))}
          {montos.map(m => <button type="button" key={m} onClick={() => setMonto(String(m))}>{pesos(m)}</button>)}
        </div>
      )}

      <div className="gasto-teclado" role="group" aria-label="Teclado del monto">
        {TECLAS.map(t => (
          <button type="button" key={t} aria-label={t === 'borrar' ? 'Borrar' : t} onClick={() => teclear(t)}>
            {t === 'borrar' ? <Icono nombre="borrar" tam={22} /> : t}
          </button>
        ))}
      </div>

      <h3 className="gasto-titulo">¿En qué se fue?</h3>
      <div className="gasto-cats" role="radiogroup" aria-label="Categoría del gasto">
        {lista.map(c => {
          const on = nueva === null && categoria === c.valor
          return (
            <button type="button" role="radio" aria-checked={on} key={c.valor} className={on ? 'on' : ''} onClick={() => escogerCategoria(c.valor)}>
              <span className="gasto-cat-icono"><Icono nombre={ICONO_CATEGORIA[c.valor] ?? 'etiqueta'} tam={22} /></span>
              <span className="gasto-cat-nombre">{c.texto}</span>
            </button>
          )
        })}
        <button type="button" role="radio" aria-checked={nueva !== null} className={nueva !== null ? 'on' : ''} onClick={() => setNueva(nueva ?? '')}>
          <span className="gasto-cat-icono"><Icono nombre="mas" tam={22} /></span>
          <span className="gasto-cat-nombre">Otra</span>
        </button>
      </div>
      {nueva !== null && (
        <>
          <input id="gasto-categoria" aria-label="Nombre de la categoría nueva" maxLength={MAX_CATEGORIA} autoFocus value={nueva}
            onChange={e => setNueva(e.target.value)} placeholder="Ej: Gasolina, Mantenimiento" />
          <small className="mut">Queda guardada: la próxima vez te aparece en la lista.</small>
        </>
      )}
      {elegida === COMPRA_MATERIAL && (
        <p className="mut gasto-nota-materiales">Sale de tu plata, pero no baja la ganancia: ya se descuenta con el costo de cada venta. Si tus precios no tienen costo puesto, escoge «Insumos».</p>
      )}

      <h3 className="gasto-titulo">¿De dónde salió la plata?</h3>
      <div className="gasto-lugares" role="radiogroup" aria-label="De dónde salió la plata">
        {LUGARES.map(l => (
          <button type="button" role="radio" aria-checked={lugar === l.valor} key={l.valor} className={lugar === l.valor ? 'on' : ''}
            onClick={() => { setLugar(l.valor); lugarTocado.current = true }}>
            <Icono nombre={l.icono} tam={18} /> {l.texto}
          </button>
        ))}
      </div>

      {!verNota ? (
        <button type="button" className="link gasto-agregar" onClick={() => setVerNota(true)}>Agregar una nota</button>
      ) : (
        <div className="campo">
          <label htmlFor="gasto-concepto">Para qué (opcional)</label>
          <input id="gasto-concepto" maxLength={120} autoFocus={!concepto} value={concepto}
            onChange={e => setConcepto(e.target.value)} placeholder="Ej: bolsas de hielo" />
        </div>
      )}
      <div className="gasto-guardar">
        <button className="big primario" type="submit" disabled={!!falta}>
          {falta ?? 'Guardar ' + pesos(n) + (dia !== hoy ? ' · ' + fechaCorta(dia) : '')}
        </button>
      </div>
    </form>
  )
}
