/*
 * tienda/whatsapp.js
 *
 * Arma los mensajes y los links de WhatsApp de la tienda.
 *
 * Quién lo usa: la ficha de producto, la lista de consulta y el botón
 * flotante de consultas.
 * Qué ofrece:
 *   - linkWhatsapp(numero, mensaje): el link https://wa.me/... o null.
 *   - mensajeProducto(producto): consulta por una pieza.
 *   - mensajeLista(items): consulta por varias piezas, con total estimado.
 *   - MENSAJE_GENERAL: consulta sin piezas.
 *
 * Todo pasa en el navegador: no se guarda nada en la base (especificación).
 */
import { formatearPrecio } from '../compartido/formato.js'

const SALUDO = '¡Hola, Nacar Atelier!'

export const MENSAJE_GENERAL = `${SALUDO} Tengo una consulta.`

/**
 * Link para abrir el chat con el mensaje ya escrito.
 * Devuelve null si no hay un número válido cargado (el botón no se muestra).
 *
 * SEGURIDAD: el número se acepta solo si son dígitos, y el mensaje se pasa
 * por encodeURIComponent. Así ningún nombre de producto (que escribe la
 * dueña) puede "romper" el link ni agregarle parámetros (por ejemplo, un "&").
 */
export function linkWhatsapp(numero, mensaje) {
  if (!/^[0-9]{10,15}$/.test(numero ?? '')) return null
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`
}

/** Mensaje para consultar por una pieza. En modo "consultar", pregunta la disponibilidad. */
export function mensajeProducto(producto) {
  const pieza = `${producto.nombre} (${formatearPrecio(producto.precioFinal)})`
  return producto.disponibilidad === 'consultar'
    ? `${SALUDO} Quiero consultar la disponibilidad de: ${pieza}`
    : `${SALUDO} Quiero consultar por: ${pieza}`
}

/**
 * Mensaje de la lista de consulta, con el formato de la especificación:
 *
 *   ¡Hola, Nacar Atelier! Quiero consultar por:
 *   • Collar de acero dorado con dije de mariquita x1 — $20.000
 *   • Pulsera de acero blanco x2 — $24.000
 *   Total estimado: $44.000
 *
 * Recibe los items disponibles: [{ nombre, cantidad, precioFinal }].
 */
export function mensajeLista(items) {
  const lineas = items.map(
    (i) => `• ${i.nombre} x${i.cantidad} — ${formatearPrecio(i.precioFinal * i.cantidad)}`,
  )
  return [
    `${SALUDO} Quiero consultar por:`,
    ...lineas,
    `Total estimado: ${formatearPrecio(totalEstimado(items))}`,
  ].join('\n')
}

/** Suma de precio final × cantidad. */
export function totalEstimado(items) {
  return items.reduce((total, i) => total + i.precioFinal * i.cantidad, 0)
}
