/*
 * compartido/api.js
 *
 * Pedidos a la API desde el navegador.
 *
 * Quién lo usa: la tienda (y el panel, más adelante).
 * Qué ofrece:
 *   - pedirJson(ruta, opciones): hace el pedido y devuelve los datos, o
 *     lanza un ErrorApi con el mensaje en español.
 *   - pedirConCache(ruta, opciones): lo mismo, pero si la misma ruta se pidió
 *     hace menos de un minuto, reusa la respuesta (por ejemplo, al volver
 *     atrás del producto al catálogo).
 *   - ErrorApi: el error, con `estado` (404, 500...) y `message`.
 */

/** Error de la API con el código HTTP. */
export class ErrorApi extends Error {
  constructor(mensaje, estado) {
    super(mensaje)
    this.name = 'ErrorApi'
    this.estado = estado
  }
}

/** Pide una ruta de la API y devuelve el JSON. */
export async function pedirJson(ruta, { signal } = {}) {
  let respuesta
  try {
    respuesta = await fetch(ruta, { headers: { Accept: 'application/json' }, signal })
  } catch (err) {
    // Si el pedido se canceló a propósito (la persona cambió de página), se
    // deja pasar tal cual para que nadie muestre un error.
    if (err.name === 'AbortError') throw err
    throw new ErrorApi('No pudimos conectarnos. Revisá tu conexión y probá de nuevo.', 0)
  }
  const datos = await respuesta.json().catch(() => null)
  if (!respuesta.ok) {
    throw new ErrorApi(
      datos?.error ?? 'Ocurrió un error. Probá de nuevo en un rato.',
      respuesta.status,
    )
  }
  return datos
}

/** Respuestas recientes: ruta → { momento, promesa }. */
const cache = new Map()
const DURACION_CACHE = 60 * 1000

/**
 * Como pedirJson, pero reusa la respuesta de la misma ruta durante un minuto.
 * Se guarda la promesa (no el resultado): dos componentes que piden lo mismo
 * a la vez comparten un solo pedido.
 */
export function pedirConCache(ruta) {
  const guardado = cache.get(ruta)
  if (guardado && Date.now() - guardado.momento < DURACION_CACHE) return guardado.promesa

  const promesa = pedirJson(ruta).catch((err) => {
    // Un error no se guarda: el próximo intento vuelve a pedir.
    cache.delete(ruta)
    throw err
  })
  cache.set(ruta, { momento: Date.now(), promesa })
  return promesa
}

/** Vacía la caché (la usan los tests). */
export function vaciarCache() {
  cache.clear()
}
