/*
 * tienda/contexto/ProveedorTienda.jsx
 *
 * Carga la configuración de la tienda y maneja la lista de consulta, y los
 * deja disponibles para toda la tienda (contextos de React).
 *
 * Quién lo usa: LayoutTienda.jsx, envolviendo todas las páginas públicas.
 * Recibe: children (las páginas).
 * Devuelve: los children dentro de los dos contextos.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useDatos } from '../../compartido/useDatos.js'
import { combinarTextos } from '../textos.js'
import {
  CLAVE,
  leerLista,
  guardarLista,
  itemDesdeProducto,
  MAXIMO_POR_PIEZA,
  MAXIMO_PIEZAS,
} from '../lista.js'
import { ContextoConfiguracion, ContextoLista } from './contextos.js'

/** Limita una cantidad entre 1 y el máximo por pieza. */
const limitar = (cantidad) => Math.min(Math.max(Math.round(cantidad), 1), MAXIMO_POR_PIEZA)

export default function ProveedorTienda({ children }) {
  // --- Configuración ---
  const { datos } = useDatos('/api/configuracion')
  const configuracion = useMemo(
    () => ({
      whatsapp: datos?.whatsapp ?? '',
      instagram: datos?.instagram || 'nacar_atelier_',
      textos: combinarTextos(datos?.textos),
      cargada: Boolean(datos),
    }),
    [datos],
  )

  // --- Lista de consulta ---
  // La función dentro de useState se ejecuta una sola vez: lee lo guardado.
  const [items, setItems] = useState(() => leerLista())

  // Cada cambio se guarda en el navegador.
  useEffect(() => guardarLista(items), [items])

  // Si la clienta tiene la tienda abierta en dos pestañas, un cambio en una
  // se refleja en la otra (el evento "storage" avisa los cambios de otras pestañas).
  useEffect(() => {
    const alCambiar = (evento) => {
      if (evento.key === CLAVE) setItems(leerLista())
    }
    window.addEventListener('storage', alCambiar)
    return () => window.removeEventListener('storage', alCambiar)
  }, [])

  /** Suma un producto (o más unidades si ya estaba). Los agotados no se pueden sumar. */
  const agregar = useCallback((producto, cantidad = 1) => {
    if (producto.disponibilidad === 'agotado') return
    setItems((actuales) => {
      const existente = actuales.find((i) => i.id === producto.id)
      if (existente) {
        return actuales.map((i) =>
          i.id === producto.id
            ? { ...itemDesdeProducto(producto), cantidad: limitar(i.cantidad + cantidad) }
            : i,
        )
      }
      if (actuales.length >= MAXIMO_PIEZAS) return actuales
      return [...actuales, itemDesdeProducto(producto, limitar(cantidad))]
    })
  }, [])

  /** Cambia la cantidad de una pieza (entre 1 y 10). */
  const cambiarCantidad = useCallback((id, cantidad) => {
    setItems((actuales) =>
      actuales.map((i) => (i.id === id ? { ...i, cantidad: limitar(cantidad) } : i)),
    )
  }, [])

  /** Saca una pieza de la lista. */
  const quitar = useCallback(
    (id) => setItems((actuales) => actuales.filter((i) => i.id !== id)),
    [],
  )

  /** Vacía la lista. */
  const vaciar = useCallback(() => setItems([]), [])

  /**
   * Actualiza nombre, precio y foto de las piezas con los datos nuevos de la
   * API (los precios pueden haber cambiado desde que se sumaron).
   */
  const actualizar = useCallback((productosPorId) => {
    setItems((actuales) =>
      actuales.map((i) => {
        const producto = productosPorId.get(i.id)
        return producto ? { ...itemDesdeProducto(producto), cantidad: i.cantidad } : i
      }),
    )
  }, [])

  const lista = useMemo(
    () => ({
      items,
      agregar,
      cambiarCantidad,
      quitar,
      vaciar,
      actualizar,
      cantidadTotal: items.reduce((total, i) => total + i.cantidad, 0),
    }),
    [items, agregar, cambiarCantidad, quitar, vaciar, actualizar],
  )

  return (
    <ContextoConfiguracion value={configuracion}>
      <ContextoLista value={lista}>{children}</ContextoLista>
    </ContextoConfiguracion>
  )
}
