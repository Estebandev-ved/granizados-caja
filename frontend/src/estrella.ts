/** Lo de cada producto en un periodo. De hoy solo se sabe cuántos (sale del celular, sin señal); de más días, también la plata. */
export interface Vendido {
  sabor: string
  unidades: number
  ingresos?: number
  ganancia?: number
}

export interface Estrella {
  /** De más a menos vendido; a igual cantidad, primero el que más plata dejó. */
  lista: Vendido[]
  unidades: number
  /** El que más ganancia dejó, solo si no es el mismo que el más vendido. */
  masDeja: Vendido | null
}

export function estrellaDe(vendidos: readonly Vendido[]): Estrella {
  const lista = vendidos.filter(v => v.unidades > 0)
    .sort((a, b) => b.unidades - a.unidades || (b.ingresos ?? 0) - (a.ingresos ?? 0) || a.sabor.localeCompare(b.sabor))
  const unidades = lista.reduce((a, v) => a + v.unidades, 0)
  const porGanancia = [...lista].sort((a, b) => (b.ganancia ?? 0) - (a.ganancia ?? 0))[0]
  const masDeja = porGanancia && (porGanancia.ganancia ?? 0) > 0 && porGanancia.sabor !== lista[0].sabor ? porGanancia : null
  return { lista, unidades, masDeja }
}
