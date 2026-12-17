/*
 * compartido/formato.js
 *
 * Formatos para mostrar datos en pantalla.
 *
 * Quién lo usa: la tienda (y el panel, más adelante).
 * Qué ofrece:
 *   - formatearPrecio(20000) → "$20.000" (pesos argentinos, sin decimales)
 */

// Se crea una sola vez: armar un Intl.NumberFormat es relativamente caro y
// se usa en cada precio de cada tarjeta.
const NUMERO_ARGENTINO = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 })

/** Precio en pesos con punto de miles: 20000 → "$20.000". */
export function formatearPrecio(pesos) {
  return `$${NUMERO_ARGENTINO.format(pesos)}`
}
