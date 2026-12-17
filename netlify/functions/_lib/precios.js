/*
 * _lib/precios.js
 *
 * Reglas de negocio de precio, disponibilidad y etiquetas. Viven en el
 * servidor (nunca en el navegador, donde se podrían modificar) y tienen
 * tests unitarios en tests/unit/precios.test.js.
 *
 * Quién lo usa: _lib/catalogo.js al armar la respuesta de cada producto.
 * Todas las funciones son "puras": reciben datos y devuelven un resultado,
 * sin leer la base ni la hora del sistema. La fecha actual se pasa como
 * parámetro (`ahora`) para poder testear, por ejemplo, un descuento vencido.
 *
 * Nada de esto se guarda en la base: se calcula en cada consulta a partir de
 * precio, descuento, stock y modoDisponibilidad, así nunca queda
 * desactualizado (por ejemplo, un descuento que venció anoche).
 */

/** Días durante los que un producto lleva la etiqueta "Nuevo". */
export const DIAS_NUEVO = 30

/** Umbral de "Últimas unidades" si la configuración no dice otro. */
export const UMBRAL_POR_DEFECTO = 2

const MS_POR_DIA = 24 * 60 * 60 * 1000

/**
 * Devuelve el porcentaje de descuento vigente (0 si no hay).
 * Un descuento está vigente si tiene un porcentaje válido y no tiene fecha
 * de fin, o la fecha de fin todavía no llegó.
 */
export function porcentajeVigente(descuento, ahora) {
  if (!descuento) return 0
  const { porcentaje, hasta } = descuento
  if (!Number.isInteger(porcentaje) || porcentaje < 1 || porcentaje > 90) return 0
  if (hasta && new Date(hasta) <= ahora) return 0
  return porcentaje
}

/**
 * Precio final con el descuento aplicado, redondeado a la centena más
 * cercana (las de 50 suben): $12.750 → $12.800, $12.740 → $12.700.
 */
export function calcularPrecioFinal(precio, descuento, ahora) {
  const porcentaje = porcentajeVigente(descuento, ahora)
  if (porcentaje === 0) return precio
  // Se calcula con enteros (precio × (100 − %)) y se divide una sola vez,
  // para no arrastrar errores de los decimales de JavaScript
  // (por ejemplo, 15000 * 0.85 da 12750.000000000002).
  const redondeado = Math.round((precio * (100 - porcentaje)) / 10000) * 100
  // Nunca $0: con precios muy bajos el redondeo podría dejarlo en cero.
  return Math.max(redondeado, 100)
}

/**
 * Disponibilidad que ve la clienta:
 *   - 'consultar': la dueña eligió "Consultar disponibilidad" (no se muestra estado)
 *   - 'agotado':   stock 0
 *   - 'ultimas':   stock entre 1 y el umbral (por defecto 2)
 *   - 'disponible': el resto
 * Con umbral 0 no existe "Últimas unidades" (solo Disponible y Agotado).
 */
export function calcularDisponibilidad(stock, modoDisponibilidad, umbral = UMBRAL_POR_DEFECTO) {
  if (modoDisponibilidad === 'consultar') return 'consultar'
  if (stock <= 0) return 'agotado'
  if (umbral > 0 && stock <= umbral) return 'ultimas'
  return 'disponible'
}

/** Indica si un producto publicado en `publicadoEn` sigue siendo "Nuevo". */
export function esNuevo(publicadoEn, ahora) {
  if (!publicadoEn) return false
  const dias = (ahora - new Date(publicadoEn)) / MS_POR_DIA
  return dias >= 0 && dias < DIAS_NUEVO
}

/**
 * Etiquetas que se muestran sobre la foto, en este orden:
 * 'nuevo', 'oferta', 'waterproof', y 'ultimas' o 'agotado'.
 */
export function calcularEtiquetas({ publicadoEn, descuento, waterproof, disponibilidad }, ahora) {
  const etiquetas = []
  if (esNuevo(publicadoEn, ahora)) etiquetas.push('nuevo')
  if (porcentajeVigente(descuento, ahora) > 0) etiquetas.push('oferta')
  if (waterproof) etiquetas.push('waterproof')
  if (disponibilidad === 'ultimas' || disponibilidad === 'agotado') etiquetas.push(disponibilidad)
  return etiquetas
}
