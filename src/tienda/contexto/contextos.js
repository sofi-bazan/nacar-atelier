/*
 * tienda/contexto/contextos.js
 *
 * Los "contextos" de React de la tienda: datos que necesitan muchos
 * componentes, sin pasarlos de padre a hijo por props.
 *
 *   - ContextoConfiguracion: WhatsApp, Instagram y textos de la tienda.
 *   - ContextoLista: la lista de consulta y las funciones para cambiarla.
 *
 * Los llena ProveedorTienda.jsx y se leen con los hooks de useTienda.js.
 * (Están en un archivo aparte para que la recarga en caliente de Vite
 * funcione bien: un archivo de componentes no debería exportar otras cosas.)
 */
import { createContext } from 'react'

export const ContextoConfiguracion = createContext(null)
export const ContextoLista = createContext(null)
