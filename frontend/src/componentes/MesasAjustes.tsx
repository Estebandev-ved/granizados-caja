import { MAX_MESAS, MAX_NOMBRE_MESA, mesasPorDefecto, siguienteMesa } from '../mesas'

/**
 * Ajustes → Perfil: «Atiendo en mesas». Prendido, pide cuántas mesas hay (se crean Mesa 1, Mesa 2…) y deja ponerle nombre
 * a cada una. Apagado, la caja funciona como siempre; lo que ya se vendió con mesa conserva su mesa en los reportes.
 */
export function MesasAjustes({ mesas, onCambio }: { mesas: string[] | undefined; onCambio: (m: string[] | undefined) => void }) {
  const prendido = !!mesas && mesas.length > 0
  const lista = mesas ?? []
  const ponerNombre = (i: number, nombre: string) => onCambio(lista.map((m, j) => (j === i ? nombre : m)))
  const quitar = (i: number) => onCambio(lista.length > 1 ? lista.filter((_, j) => j !== i) : lista)
  const agregar = () => lista.length < MAX_MESAS && onCambio([...lista, siguienteMesa(lista)])
  return (
    <>
      <div className="interruptor-fila">
        <span><b>Atiendo en mesas</b><small>Anotas qué mesa pide cada cosa y ves cuál deja más y qué se pide más</small></span>
        <button role="switch" aria-checked={prendido} aria-label="Atiendo en mesas" className={'interruptor' + (prendido ? ' on' : '')}
          onClick={() => onCambio(prendido ? undefined : mesasPorDefecto(6))}><i /></button>
      </div>
      {prendido && (
        <>
          <span className="campo-etiqueta">¿Cuántas mesas tienes?</span>
          <div className="qty compacta">
            <button aria-label="Quitar una mesa" onClick={() => quitar(lista.length - 1)}>−</button>
            <span>{lista.length}</span>
            <button aria-label="Agregar una mesa" onClick={agregar}>+</button>
          </div>
          <p className="mut" style={{ margin: '4px 0 8px' }}>Si quieres, ponles nombre: «Terraza 1», «Barra», «VIP». Procura no cambiarlos a cada rato: lo vendido antes queda con el nombre viejo.</p>
          <div className="mesas-editor">
            {lista.map((m, i) => (
              <div className="mesa-edit" key={i}>
                <input className="campo-bienvenida" maxLength={MAX_NOMBRE_MESA} aria-label={'Nombre de la mesa ' + (i + 1)} value={m}
                  onChange={e => ponerNombre(i, e.target.value)} />
                {lista.length > 1 && <button type="button" aria-label={'Quitar ' + m} onClick={() => quitar(i)}>Quitar</button>}
              </div>
            ))}
          </div>
        </>
      )}
    </>
  )
}
