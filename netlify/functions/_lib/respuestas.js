/*
 * _lib/respuestas.js
 *
 * Arma las respuestas HTTP de la API, siempre en JSON y con el código
 * correcto. Así todas las funciones responden igual.
 *
 * Quién lo usa: todas las funciones de netlify/functions/.
 * Qué devuelve: objetos `Response` (el estándar web que usan las funciones
 * de Netlify en su versión 2).
 *
 * Formato:
 *   - éxito: los datos tal cual, por ejemplo  [{...}, {...}]  o  {...}
 *   - error: { "error": "mensaje para mostrar" }
 */

const ENCABEZADOS_BASE = {
  'Content-Type': 'application/json; charset=utf-8',
  // Los datos cambian desde el panel (stock, precios) y la dueña espera ver
  // el cambio al instante: no se guardan en caché.
  'Cache-Control': 'no-store',
}

/** Respuesta exitosa con datos (200 por defecto, 201 al crear). */
export function json(datos, estado = 200, encabezadosExtra = {}) {
  return new Response(JSON.stringify(datos), {
    status: estado,
    headers: { ...ENCABEZADOS_BASE, ...encabezadosExtra },
  })
}

/** Respuesta de error con un mensaje que se puede mostrar a la persona. */
export function error(estado, mensaje) {
  return json({ error: mensaje }, estado)
}

/** 400: los datos enviados no son válidos. */
export const datosInvalidos = (mensaje = 'Los datos enviados no son válidos.') =>
  error(400, mensaje)

/** 404: no existe lo que se pidió. */
export const noEncontrado = (mensaje = 'No encontramos lo que buscabas.') => error(404, mensaje)

/**
 * 405: el endpoint no acepta ese método (por ejemplo, un POST a un endpoint
 * que solo sirve para leer). El encabezado Allow dice cuáles sí acepta.
 */
export function metodoNoPermitido(permitidos) {
  return new Response(JSON.stringify({ error: 'Método no permitido.' }), {
    status: 405,
    headers: { ...ENCABEZADOS_BASE, Allow: permitidos.join(', ') },
  })
}

/**
 * 500: error inesperado.
 *
 * SEGURIDAD: al navegador solo llega un mensaje genérico. El detalle (mensaje
 * del error, stack, consulta que falló) puede revelar cómo está armada la
 * base o el servidor, y eso le sirve a un atacante para buscar huecos. El
 * detalle completo va al log de Netlify (console.error), que solo ve Sofía.
 */
export function errorInterno(err, contexto = '') {
  console.error(`[error interno] ${contexto}`, err)
  return error(500, 'Ocurrió un error. Probá de nuevo en un rato.')
}
