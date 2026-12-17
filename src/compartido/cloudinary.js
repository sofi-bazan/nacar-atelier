/*
 * compartido/cloudinary.js
 *
 * URLs optimizadas de las fotos de Cloudinary, para la tienda y el panel.
 *
 * Qué ofrece:
 *   - urlFoto(url, ancho): la URL de la foto en ese ancho, en el formato más
 *     liviano que acepte el navegador.
 *   - srcSetFoto(url, anchos): el atributo srcset con varios anchos.
 *
 * Cómo funciona: Cloudinary transforma la foto según lo que diga la URL,
 * entre "/upload/" y el nombre del archivo. Por ejemplo:
 *   https://res.cloudinary.com/demo/image/upload/v123/nacar-atelier/productos/abc.jpg
 *   https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_400/v123/nacar-atelier/productos/abc.jpg
 *     f_auto   formato automático: AVIF o WebP si el navegador los acepta, si no JPEG
 *     q_auto   calidad automática: la más baja que no se nota
 *     c_limit  achicar sin agrandar (una foto chica no se estira)
 *     w_400    ancho de 400 px
 * Cada versión se genera una sola vez y queda en caché (cuenta como
 * transformación del plan gratis una sola vez).
 *
 * Las fotos que NO son de Cloudinary (las de muestra de public/img/) se
 * devuelven sin cambios.
 */

/** true si la URL es de una foto subida a Cloudinary. */
export function esDeCloudinary(url) {
  return (
    typeof url === 'string' &&
    url.startsWith('https://res.cloudinary.com/') &&
    url.includes('/upload/')
  )
}

/** URL de la foto en ese ancho, con formato y calidad automáticos. */
export function urlFoto(url, ancho) {
  if (!esDeCloudinary(url)) return url
  return url.replace('/upload/', `/upload/f_auto,q_auto,c_limit,w_${ancho}/`)
}

/**
 * srcset con varios anchos: "url400 400w, url800 800w, …". El navegador elige
 * la más chica que alcance para la pantalla (y la densidad: un celular con
 * pantalla "retina" pide una más grande). Devuelve undefined si la foto no es
 * de Cloudinary (no hay versiones para elegir).
 */
export function srcSetFoto(url, anchos) {
  if (!esDeCloudinary(url)) return undefined
  return anchos.map((ancho) => `${urlFoto(url, ancho)} ${ancho}w`).join(', ')
}
