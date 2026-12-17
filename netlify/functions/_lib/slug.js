/*
 * _lib/slug.js
 *
 * Genera el "slug" de un texto: la versión apta para URL de un nombre.
 *   "Collar de ágata natural" → "collar-de-agata-natural"
 *
 * Quién lo usa: el script de datos de prueba, y el panel al crear productos
 * y colecciones (etapa 4).
 * Recibe: un texto. Devuelve: el slug (puede quedar vacío si el texto no
 * tenía letras ni números; quien lo llama tiene que controlarlo).
 */

const LARGO_MAXIMO = 80

/** Convierte un texto en slug. */
export function generarSlug(texto) {
  return (
    String(texto)
      // Separa cada letra de su tilde ("á" pasa a "a" + "´")...
      .normalize('NFD')
      // ...y borra las tildes y diéresis sueltas que quedaron.
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      // Todo lo que no sea letra o número se vuelve un guion.
      .replace(/[^a-z0-9]+/g, '-')
      // Sin guiones al principio ni al final.
      .replace(/^-+|-+$/g, '')
      .slice(0, LARGO_MAXIMO)
      // Si el recorte dejó un guion al final, se saca.
      .replace(/-+$/, '')
  )
}
