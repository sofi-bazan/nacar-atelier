/*
 * configuracion.js  →  GET /api/configuracion
 *
 * Datos públicos de la tienda que la dueña edita desde el panel: el número de
 * WhatsApp para las consultas, el usuario de Instagram y los textos.
 *
 * Quién lo usa: toda la tienda (botón de WhatsApp, pie de página, textos).
 * Recibe: nada.
 * Devuelve: 200 con { whatsapp, instagram, textos }, 405 si no es GET.
 *
 * El umbral de "Últimas unidades" NO se devuelve: lo usa solo el servidor
 * para calcular la disponibilidad.
 */
import { obtenerDb } from './_lib/db.js'
import { json, metodoNoPermitido, errorInterno } from './_lib/respuestas.js'
import { leerConfiguracion } from './_lib/catalogo.js'

export default async function handler(req) {
  if (req.method !== 'GET') return metodoNoPermitido(['GET'])
  try {
    const db = await obtenerDb()
    const { whatsapp, instagram, textos } = await leerConfiguracion(db)
    // SEGURIDAD: datos de más. Se eligen los campos uno por uno en vez de
    // devolver el documento entero.
    return json({ whatsapp, instagram, textos })
  } catch (err) {
    return errorInterno(err, 'GET /api/configuracion')
  }
}
