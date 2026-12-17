/*
 * tienda/lista.js
 *
 * Guarda y lee la lista de consulta en el navegador (localStorage), para que
 * no se pierda si la clienta cierra Instagram y vuelve (especificación).
 *
 * Quién lo usa: el proveedor de la tienda (contexto/ProveedorTienda.jsx).
 * Qué ofrece:
 *   - leerLista(): los items guardados (siempre un array válido).
 *   - guardarLista(items).
 *   - itemDesdeProducto(producto, cantidad): arma un item a partir de un
 *     producto de la API.
 *   - MAXIMO_POR_PIEZA, MAXIMO_PIEZAS.
 *
 * Cada item: { id, slug, nombre, cantidad, precioFinal, foto }
 * No descuenta stock ni se guarda nada en la base: es solo una ayuda para
 * armar el mensaje de WhatsApp.
 */

export const CLAVE = 'nacar-lista-v1'
export const MAXIMO_POR_PIEZA = 10
export const MAXIMO_PIEZAS = 30

/**
 * Indica si un item leído del navegador tiene la forma esperada.
 *
 * SEGURIDAD: localStorage lo puede modificar cualquiera desde las DevTools,
 * o una extensión del navegador. Se valida cada campo antes de usarlo: un
 * dato roto no puede colgar la página, y la foto solo se acepta si es una
 * ruta propia o una URL https (nunca "javascript:" ni "data:").
 */
function esItemValido(item) {
  return (
    item !== null &&
    typeof item === 'object' &&
    typeof item.id === 'string' &&
    /^[a-f\d]{24}$/i.test(item.id) &&
    typeof item.slug === 'string' &&
    /^[a-z0-9-]{1,100}$/.test(item.slug) &&
    typeof item.nombre === 'string' &&
    item.nombre.length <= 100 &&
    Number.isInteger(item.cantidad) &&
    item.cantidad >= 1 &&
    item.cantidad <= MAXIMO_POR_PIEZA &&
    Number.isInteger(item.precioFinal) &&
    item.precioFinal >= 0 &&
    (item.foto === null || (typeof item.foto === 'string' && /^(\/|https:\/\/)/.test(item.foto)))
  )
}

/** Lee la lista guardada. Si no hay, o está rota, devuelve []. */
export function leerLista(almacen = globalThis.localStorage) {
  try {
    const datos = JSON.parse(almacen?.getItem(CLAVE) ?? '[]')
    if (!Array.isArray(datos)) return []
    return datos.filter(esItemValido).slice(0, MAXIMO_PIEZAS)
  } catch {
    // JSON roto, o el navegador no deja usar localStorage (modo privado viejo).
    return []
  }
}

/** Guarda la lista. Si el navegador no deja (sin espacio, modo privado), sigue sin guardar. */
export function guardarLista(items, almacen = globalThis.localStorage) {
  try {
    almacen?.setItem(CLAVE, JSON.stringify(items))
  } catch {
    // La lista sigue funcionando en memoria mientras la página esté abierta.
  }
}

/** Arma un item de la lista a partir de un producto de la API. */
export function itemDesdeProducto(producto, cantidad = 1) {
  return {
    id: producto.id,
    slug: producto.slug,
    nombre: producto.nombre,
    cantidad,
    precioFinal: producto.precioFinal,
    foto: producto.fotos?.[0]?.url ?? null,
  }
}
