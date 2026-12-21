import { useState } from 'react'
import { MAX_ETIQUETA, MAX_PROVEEDOR, RUBROS, TIPOS, textoPerfil, tiposDelNegocio, type Perfil, type Rubro } from '../perfil'
import type { Tipo } from '../tipos'
import { api, sesion } from '../api'
import { recordarLogo } from '../logo'
import { LogoAjustes, type LogoElegido } from './LogoAjustes'
import { MesasAjustes } from './MesasAjustes'
import { PaletaPropia } from './PaletaPropia'
import { SelectorColor } from './SelectorColor'

/** Editar el perfil del negocio desde Ajustes: nombre, rubro y qué funciones usa. */
export function PerfilAjustes({ actual, onGuardar, hayCalle }: { actual: Perfil; onGuardar: (p: Perfil) => Promise<void>; hayCalle: boolean }) {
  const [p, setP] = useState<Perfil>(actual)
  const [guardando, setGuardando] = useState(false)
  const [logo, setLogo] = useState<LogoElegido>(undefined)
  const [errorLogo, setErrorLogo] = useState('')
  // Primero sube el logo: si no hay señal no se guarda el perfil apuntando a un logo que no llegó
  const guardar = async () => {
    setGuardando(true)
    setErrorLogo('')
    try {
      let nuevo = p
      if (typeof logo === 'string') {
        await api.guardarLogo(logo)
        nuevo = { ...p, logo: Date.now() }
        recordarLogo(nuevo.logo!, logo)
      } else if (logo === null) {
        await api.quitarLogo()
        nuevo = { ...p, logo: undefined }
      }
      await onGuardar(nuevo)
    } catch (e) {
      setErrorLogo('No se pudo guardar el logo: ' + (e instanceof Error ? e.message : 'revisa la señal'))
    } finally {
      setGuardando(false)
    }
  }
  const nombreDeCuenta = sesion.nombreNegocio
  const valido = p.nombre.trim().length > 0 && textoPerfil(p).length < 1500
  const ponerEtiqueta = (t: Tipo, texto: string) => setP({ ...p, etiquetas: { ...p.etiquetas, [t]: texto } })

  return (
    <>
      <h2>Perfil del negocio</h2>
      <p>El nombre sale arriba en la app; el rubro cambia las palabras y los íconos que ves.</p>
      <label className="campo-etiqueta" htmlFor="perfil-nombre">Nombre del negocio</label>
      <input id="perfil-nombre" className="campo-bienvenida" maxLength={40} value={p.nombre} readOnly={!!nombreDeCuenta}
        onChange={e => setP({ ...p, nombre: e.target.value })} />
      {nombreDeCuenta && <p className="campo-nota">Es el mismo nombre de tu cuenta de Antigravity. Si lo cambias allá, aquí se actualiza al volver a entrar.</p>}
      <span className="campo-etiqueta">Rubro</span>
      <div className="chips">
        {(Object.keys(RUBROS) as Rubro[]).map(r => (
          <button key={r} className={p.rubro === r ? 'on' : ''} onClick={() => setP({ ...p, rubro: r })}>{RUBROS[r].titulo}</button>
        ))}
      </div>
      <LogoAjustes perfil={p} elegido={logo} onElegir={setLogo} />
      <span className="campo-etiqueta">Color de tu caja</span>
      <SelectorColor actual={p.marca ? null : p.color} onElegir={color => setP({ ...p, color, marca: undefined })} />
      <PaletaPropia marca={p.marca} fondo={p.fondo} onCambio={c => setP({ ...p, ...c })} />
      {/* Los rubros sin tamaños (crochet, tienda…) se organizan con categorías */}
      {tiposDelNegocio(p).length > 1 && (
        <>
          <span className="campo-etiqueta">Cómo llamas a los tipos de producto</span>
          <p className="mut" style={{ margin: '0 0 6px' }}>Déjalos en blanco para usar los del rubro. Ej: Sencillo, Doble, Familiar.</p>
          <div className="dos">
            {TIPOS.map(t => (
              <input key={t} className="campo-bienvenida" maxLength={MAX_ETIQUETA} aria-label={'Nombre del tipo ' + RUBROS[p.rubro].etiquetas[t]}
                placeholder={RUBROS[p.rubro].etiquetas[t]} value={p.etiquetas?.[t] ?? ''} onChange={e => ponerEtiqueta(t, e.target.value)} />
            ))}
          </div>
        </>
      )}
      <label className="campo-etiqueta" htmlFor="perfil-proveedor">A quién le compras (opcional)</label>
      <input id="perfil-proveedor" className="campo-bienvenida" maxLength={MAX_PROVEEDOR} placeholder="Tu proveedor" value={p.proveedor ?? ''} onChange={e => setP({ ...p, proveedor: e.target.value })} />
      <div className="interruptor-fila">
        <span><b>Trabajo con equipo</b><small>Muestra Equipo en Ajustes</small></span>
        <button role="switch" aria-checked={p.equipo} aria-label="Trabajo con equipo" className={'interruptor' + (p.equipo ? ' on' : '')} onClick={() => setP({ ...p, equipo: !p.equipo })}><i /></button>
      </div>
      {p.equipo && (
        <div className="interruptor-fila">
          <span>
            <b>Mi equipo gana comisión</b>
            <small>{p.comision === false
              ? 'Apagado: son cajeros. Reciben la plata y ven el inventario, sin comisiones ni carga.'
              : 'Sacan su carga y ganan por lo que venden. Antes de apagarlo, págales lo pendiente.'}</small>
          </span>
          <button role="switch" aria-checked={p.comision !== false} aria-label="Mi equipo gana comisión" className={'interruptor' + (p.comision !== false ? ' on' : '')} onClick={() => setP({ ...p, comision: p.comision === false })}><i /></button>
        </div>
      )}
      <div className="interruptor-fila">
        <span><b>Salgo a vender a la calle</b><small>{hayCalle ? 'Muestra el plan de ventas en la calle en Ajustes' : 'Muestra «Lo que llevo hoy» en Vender'}</small></span>
        <button role="switch" aria-checked={p.calle !== false} aria-label="Salgo a vender a la calle" className={'interruptor' + (p.calle !== false ? ' on' : '')} onClick={() => setP({ ...p, calle: p.calle === false })}><i /></button>
      </div>
      <div className="interruptor-fila">
        <span><b>Fío a mis clientes</b><small>Muestra «Me deben» y el botón Fiado</small></span>
        <button role="switch" aria-checked={p.fiados} aria-label="Fío a mis clientes" className={'interruptor' + (p.fiados ? ' on' : '')} onClick={() => setP({ ...p, fiados: !p.fiados })}><i /></button>
      </div>
      <MesasAjustes mesas={p.mesas} onCambio={mesas => setP({ ...p, mesas })} />
      {errorLogo && <p className="campo-nota">{errorLogo}</p>}
      <button className="big primario" disabled={!valido || guardando} onClick={() => void guardar()}>
        {guardando ? 'Guardando…' : 'Guardar'}
      </button>
    </>
  )
}
