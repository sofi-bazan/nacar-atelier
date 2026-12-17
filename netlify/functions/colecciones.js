/*
 * colecciones.js  →  GET /api/colecciones
 *
 * Lista de colecciones (Colección Dorado, Naturaleza, etc.), en el orden que
 * eligió la dueña.
 *
 * Quién lo usa: el inicio y los filtros del catálogo.
 * Recibe: nada.
 * Devuelve: 200 con [{ id, nombre, slug, descripcion, orden }], 405 si no es GET.
 */
import { obtenerDb } from './_lib/db.js'
import { json, metodoNoPermitido, errorInterno } from './_lib/respuestas.js'
import { coleccionPublica } from './_lib/catalogo.js'

export default async function handler(req) {
  if (req.method !== 'GET') return metodoNoPermitido(['GET'])
  try {
    const db = await obtenerDb()
    const colecciones = await db.collection('colecciones').find().sort({ orden: 1 }).toArray()
    return json(colecciones.map(coleccionPublica))
  } catch (err) {
    return errorInterno(err, 'GET /api/colecciones')
  }
}
