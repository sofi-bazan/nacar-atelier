/*
 * _lib/fotos.js
 *
 * Fotos de los productos: las fotos de muestra y el borrado (que separa las
 * de muestra de las de Cloudinary).
 *
 * Quién lo usa:
 *   - scripts/lib/datos-prueba.js (fotos de muestra para los productos de prueba).
 *   - admin-productos.js, al eliminar un producto o quitarle fotos.
 * Qué ofrece:
 *   - FOTOS_DEMO, FOTO_DEMO, fotosDemoPara(categoria, variante).
 *   - esFotoDemo(publicId): si una foto es de muestra (un archivo de public/).
 *   - borrarFotosDeCloudinary(publicIds): borra de Cloudinary las que son de
 *     Cloudinary. Las de muestra se ignoran: no están ahí.
 */
import { borrarDeCloudinary } from './cloudinary.js'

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
  await borrarDeCloudinary(publicIds.filter((id) => !esFotoDemo(id)))
}
