/*
 * _lib/fotos.js
 *
 * Borrado de fotos en Cloudinary.
 *
 * Quién lo usa: admin-productos.js al eliminar un producto (y, desde la
 * etapa 6, al reemplazar o quitar una foto).
 * Recibe: una lista de public_id de Cloudinary.
 * Devuelve: nada si salió bien; lanza un error si no se pudieron borrar.
 *
 * ESTADO: el SDK de Cloudinary y la subida de fotos llegan en la etapa 6.
 * Hasta entonces ningún producto puede tener fotos, así que esta función:
 *   - con una lista vacía, no hace nada (el caso normal hoy);
 *   - con fotos, lanza un error A PROPÓSITO.
 * Así, si por algún motivo apareciera un producto con fotos, NO se borra de
 * la base dejando sus fotos huérfanas en Cloudinary: se cumple la regla de la
 * especificación ("si Cloudinary falla, el producto no se borra").
 */

/** Borra estas fotos de Cloudinary. */
export async function borrarFotosDeCloudinary(publicIds) {
  if (publicIds.length === 0) return
  throw new Error('El borrado de fotos en Cloudinary todavía no está implementado (etapa 6).')
}
