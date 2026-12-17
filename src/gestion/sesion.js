/*
 * gestion/sesion.js
 *
 * Contexto y hook de la sesión del panel.
 *
 *   const { usuario, ingresar, salir } = useSesion()
 *
 * Lo llena ProveedorSesion (en Gestion.jsx).
 */
import { createContext, useContext } from 'react'

export const ContextoSesion = createContext(null)

/** Datos y acciones de la sesión de la administradora. */
export function useSesion() {
  const valor = useContext(ContextoSesion)
  if (!valor) throw new Error('useSesion() tiene que usarse dentro del panel')
  return valor
}
