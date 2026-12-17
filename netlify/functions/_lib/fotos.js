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

/** Arma una foto de muestra a partir de un archivo de public/img/ y su tamaño real. */
function fotoDemo(archivo, ancho, alto) {
  return Object.freeze({
    publicId: `${PREFIJO_DEMO}${archivo.replace(/\.\w+$/, '')}`,
    url: `/img/${archivo}`,
    ancho,
    alto,
    orden: 0,
  })
}

/**
 * Fotos de muestra (archivos de public/img/, provistos por la marca). Las
 * usan los productos de prueba hasta que haya fotos reales en Cloudinary.
 */
export const FOTOS_DEMO = Object.freeze({
  nacar: fotoDemo('muestra-nacar.jpeg', 447, 447),
  cadenas: fotoDemo('muestra-1.jpeg', 1242, 1600),
  pulseras: fotoDemo('muestra-2.jpeg', 1290, 1469),
  mesaFeria: fotoDemo('feria-2.jpeg', 960, 1280),
})

/** La foto de muestra general (la concha de nácar). */
export const FOTO_DEMO = FOTOS_DEMO.nacar

/**
 * Fotos de muestra de un producto de prueba según su categoría, con el
 * orden ya puesto (la primera es la principal). `variante` alterna entre
 * combinaciones, para que no todas las piezas se vean iguales:
 *   collares → cadenas + mesa de la feria, mesa + cadenas, o solo cadenas
 *   pulseras → pulseras en la muñeca
 *   aros y anillos → la concha de nácar
 */
export function fotosDemoPara(categoria, variante = 0) {
  const opcionesCollares = [
    [FOTOS_DEMO.cadenas, FOTOS_DEMO.mesaFeria],
    [FOTOS_DEMO.mesaFeria, FOTOS_DEMO.cadenas],
    [FOTOS_DEMO.cadenas],
  ]
  const fotos = {
    collares: opcionesCollares[variante % opcionesCollares.length],
    pulseras: [FOTOS_DEMO.pulseras],
  }[categoria] ?? [FOTOS_DEMO.nacar]
  return fotos.map((foto, orden) => ({ ...foto, orden }))
}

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
