/*
 * materiales.js  →  GET /api/materiales
 *
 * Lista de materiales con su ficha de cuidados, ordenados por nombre.
 *
 * Quién lo usa: los filtros del catálogo y la página "Cuidá tu joya".
 * Recibe: nada.
 * Devuelve: 200 con [{ id, nombre, durabilidad, color, resistenciaAgua,
 * idealPara, cuidados }], 405 si no es GET.
 */
import { obtenerDb } from './_lib/db.js'
import { json, metodoNoPermitido, errorInterno } from './_lib/respuestas.js'
import { materialPublico } from './_lib/catalogo.js'

export default async function handler(req) {
  if (req.method !== 'GET') return metodoNoPermitido(['GET'])
  try {
    const db = await obtenerDb()
    const materiales = await db
      .collection('materiales')
      .find()
      // Orden alfabético en español ("Acero" antes que "Ágata" y no al final).
      .sort({ nombre: 1 })
      .collation({ locale: 'es' })
      .toArray()
    return json(materiales.map(materialPublico))
  } catch (err) {
    return errorInterno(err, 'GET /api/materiales')
  }
}
