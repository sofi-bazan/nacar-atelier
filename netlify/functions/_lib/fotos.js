/*
 * _lib/fotos.js
 *
 * Fotos de los productos: la foto de muestra y el borrado en Cloudinary.
 *
 * Quién lo usa:
 *   - scripts/lib/datos-prueba.js (FOTO_DEMO, para los productos de prueba).
 *   - admin-productos.js al eliminar un producto (y, desde la etapa 6, al
 *     reemplazar o quitar una foto).
 * Qué ofrece:
 *   - FOTO_DEMO: la foto de muestra, que se sirve desde el propio sitio.
 *   - esFotoDemo(publicId): si una foto es la de muestra.
 *   - borrarFotosDeCloudinary(publicIds): borra fotos de Cloudinary.
 *
 * ESTADO: el SDK de Cloudinary y la subida de fotos llegan en la etapa 6.
 * Hasta entonces, borrarFotosDeCloudinary:
 *   - ignora la foto de muestra (no está en Cloudinary: es un archivo de public/);
 *   - con cualquier otra foto, lanza un error A PROPÓSITO. Así, si por algún
 *     motivo apareciera un producto con fotos de Cloudinary, NO se borra de la
 *     base dejando sus fotos huérfanas: se cumple la regla de la
 *     especificación ("si Cloudinary falla, el producto no se borra").
 */

/** Prefijo de los public_id que no son de Cloudinary sino fotos de muestra. */
const PREFIJO_DEMO = 'demo/'

/**
 * Foto de muestra: public/img/muestra-nacar.jpeg (447 × 447 px).
 * La usan los productos de prueba hasta que haya fotos reales.
 */
export const FOTO_DEMO = Object.freeze({
  publicId: `${PREFIJO_DEMO}muestra-nacar`,
  url: '/img/muestra-nacar.jpeg',
  ancho: 447,
  alto: 447,
  orden: 0,
})

/** true si la foto es de muestra (no está en Cloudinary). */
export function esFotoDemo(publicId) {
  return publicId.startsWith(PREFIJO_DEMO)
}

/** Borra estas fotos de Cloudinary (las de muestra se ignoran). */
export async function borrarFotosDeCloudinary(publicIds) {
  const deCloudinary = publicIds.filter((id) => !esFotoDemo(id))
  if (deCloudinary.length === 0) return
  throw new Error('El borrado de fotos en Cloudinary todavía no está implementado (etapa 6).')
}
