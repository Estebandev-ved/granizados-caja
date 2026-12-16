import { useEffect, useState } from 'react'
import { api } from '../api'
import { NOVEDADES, PROXIMAMENTE, paraPerfil, textoMeSirve, type Novedad } from '../novedades'
import { usePerfil } from '../perfil'
import type { Idea } from '../tipos'
import { Icono } from './Icono'
import { Sheet } from './Sheet'

const MAX = 500

/** Las ideas de este negocio: se piden al abrir y cada una que manda se suma arriba. Necesita señal. */
function useIdeas(avisar: (m: string) => void) {
  const [ideas, setIdeas] = useState<Idea[] | null>(null)
  const [mandando, setMandando] = useState(false)
  useEffect(() => {
    let vivo = true
    api.ideas().then(l => { if (vivo) setIdeas(l) }, () => { if (vivo) setIdeas([]) })
    return () => { vivo = false }
  }, [])
  const mandar = async (texto: string): Promise<boolean> => {
    setMandando(true)
    try {
      const nueva = await api.mandarIdea(texto)
      setIdeas(l => [nueva, ...(l ?? [])])
      return true
    } catch (e) {
      avisar((e instanceof Error && e.message ? e.message : 'No se pudo mandar, revisa la señal'))
      return false
    } finally {
      setMandando(false)
    }
  }
  return { ideas, mandando, mandar }
}

function Entrada({ n }: { n: Novedad }) {
  return (
    <section className="novedad">
      <h3>{n.titulo}</h3>
      <ul>{n.items.map(i => <li key={i.texto}><span className="novedad-icono" aria-hidden="true"><Icono nombre={i.icono} tam={17} /></span><span>{i.texto}</span></li>)}</ul>
    </section>
  )
}

/** Escribir una idea: llega directo a quien lleva la caja. */
function FormIdea({ mandando, onMandar }: { mandando: boolean; onMandar: (t: string) => Promise<boolean> }) {
  const [texto, setTexto] = useState('')
  const listo = texto.trim().length >= 3
  return (
    <div className="idea-form">
      <label htmlFor="idea-texto" className="campo-etiqueta">¿Qué te gustaría que la caja tuviera?</label>
      <textarea id="idea-texto" className="nota-texto" rows={3} maxLength={MAX} value={texto} onChange={e => setTexto(e.target.value)}
        placeholder="Por ejemplo: poder imprimir el recibo, o ver las ventas por hora…" />
      <div className="idea-pie">
        <small className="mut">{texto.length}/{MAX}</small>
        <button type="button" className="big primario" disabled={!listo || mandando}
          onClick={async () => { if (await onMandar(texto)) setTexto('') }}>
          {mandando ? 'Enviando…' : 'Enviar idea'}
        </button>
      </div>
    </div>
  )
}

/** Lo que estamos pensando: un toque en «Me sirve» y queda anotado para decidir qué sigue. */
function LoQueViene({ ideas, mandando, onMandar }: { ideas: Idea[] | null; mandando: boolean; onMandar: (t: string) => Promise<boolean> }) {
  return (
    <section className="viene">
      <h3>Lo que estamos pensando</h3>
      <p className="ayuda">No es una promesa: tú nos dices cuál te serviría y eso decide qué hacemos primero.</p>
      {PROXIMAMENTE.map(p => {
        const ya = !!ideas?.some(i => i.texto === textoMeSirve(p))
        return (
          <div className="viene-fila" key={p.id}>
            <div><b>{p.titulo}</b><small>{p.detalle}</small></div>
            <button type="button" className={'chip' + (ya ? ' on' : '')} disabled={ya || mandando || ideas === null}
              onClick={() => void onMandar(textoMeSirve(p))}>
              {ya ? <><Icono nombre="check" /> Te sirve</> : 'Me sirve'}
            </button>
          </div>
        )
      })}
    </section>
  )
}

/** Todo junto en Ajustes: lo nuevo, lo que viene, la caja para escribir y lo que ya mandó. */
export function PanelNovedades({ avisar }: { avisar: (m: string) => void }) {
  const perfil = usePerfil()
  const { ideas, mandando, mandar } = useIdeas(avisar)
  const mias = (ideas ?? []).filter(i => !i.texto.startsWith('Me sirve: '))
  const enviar = async (t: string) => { const ok = await mandar(t); if (ok) avisar('Gracias, ya nos llegó'); return ok }
  return (
    <>
      <h2 className="aj-subtitulo">Lo último que cambió</h2>
      {paraPerfil(NOVEDADES, perfil).map(n => <Entrada key={n.id} n={n} />)}
      <LoQueViene ideas={ideas} mandando={mandando} onMandar={enviar} />
      <section className="viene">
        <h3>Cuéntanos tu idea</h3>
        <FormIdea mandando={mandando} onMandar={enviar} />
      </section>
      {mias.length > 0 && (
        <section className="viene">
          <h3>Lo que nos has contado</h3>
          <ul className="ideas-mias">
            {mias.slice(0, 10).map(i => (
              <li key={i.id}><span>{i.texto}</span><small className="mut">{new Date(i.creadaEn).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })}</small></li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

/** Sale sola cuando la caja se actualizó y hay algo que contar. Una vez por versión. */
export function NovedadesHoja({ abierto, novedades, avisar, onCerrar }: {
  abierto: boolean
  novedades: Novedad[]
  avisar: (m: string) => void
  onCerrar: () => void
}) {
  return (
    <Sheet abierto={abierto} onCerrar={onCerrar}>
      <ContenidoHoja novedades={novedades} avisar={avisar} onCerrar={onCerrar} />
    </Sheet>
  )
}

function ContenidoHoja({ novedades, avisar, onCerrar }: { novedades: Novedad[]; avisar: (m: string) => void; onCerrar: () => void }) {
  const [idea, setIdea] = useState(false)
  const [enviada, setEnviada] = useState(false)
  const { mandando, mandar } = useIdeas(avisar)
  return (
    <div className="novedades-hoja">
      <h2><Icono nombre="nuevo" tam={22} /> Qué hay de nuevo</h2>
      {novedades.map(n => <Entrada key={n.id} n={n} />)}
      {idea && !enviada && <FormIdea mandando={mandando} onMandar={async t => { const ok = await mandar(t); if (ok) setEnviada(true); return ok }} />}
      {enviada && <p className="idea-gracias"><Icono nombre="check" tam={18} /> Gracias, ya nos llegó</p>}
      <div className="acciones">
        <button type="button" className="big primario" onClick={onCerrar}>Entendido</button>
        {!idea && <button type="button" className="link" onClick={() => setIdea(true)}><Icono nombre="idea" tam={17} /> Contarnos qué te gustaría que tuviera</button>}
      </div>
    </div>
  )
}
