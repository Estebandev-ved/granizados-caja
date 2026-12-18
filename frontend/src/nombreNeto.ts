/**
 * El aviso de que la caja ahora se llama Neto+: sale una sola vez en cada celular o computador, a quien ya la usaba.
 * Una caja nueva (la que ve la bienvenida) nunca conoció el nombre viejo, así que se marca como vista sin mostrarla.
 */
const CLAVE = 'neto:nombre-visto'

export function nombreNetoVisto(): boolean {
  try { return localStorage.getItem(CLAVE) !== null } catch { return false }
}

export function marcarNombreNetoVisto() {
  try { localStorage.setItem(CLAVE, '1') } catch { /* sin almacenamiento: se vuelve a mostrar */ }
}
