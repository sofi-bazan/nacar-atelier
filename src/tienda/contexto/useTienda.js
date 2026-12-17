/*
 * tienda/contexto/useTienda.js
 *
 * Hooks para leer los contextos de la tienda.
 *
 *   const { whatsapp, instagram, textos } = useConfiguracion()
 *   const { items, agregar, cambiarCantidad, quitar, vaciar, cantidadTotal } = useLista()
 *
 * Tienen que usarse dentro de <ProveedorTienda> (lo pone LayoutTienda).
 */
import { useContext } from 'react'
import { ContextoConfiguracion, ContextoLista } from './contextos.js'

/** Configuración de la tienda. */
export function useConfiguracion() {
  const valor = useContext(ContextoConfiguracion)
  if (!valor) throw new Error('useConfiguracion() tiene que usarse dentro de <ProveedorTienda>')
  return valor
}

/** Lista de consulta. */
export function useLista() {
  const valor = useContext(ContextoLista)
  if (!valor) throw new Error('useLista() tiene que usarse dentro de <ProveedorTienda>')
  return valor
}
