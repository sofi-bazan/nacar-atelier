/*
 * admin-sesion.js  →  GET /api/admin-sesion
 *
 * Dice si hay una sesión abierta y de quién.
 *
 * Quién lo usa: el panel al cargar, para decidir si muestra el login o la
 * gestión (el panel no puede leer la cookie: es HttpOnly).
 * Recibe: la cookie de sesión y el encabezado X-Requested-With.
 * Devuelve: 200 { usuario }, 401 sin sesión válida, 403 si no viene del
 * panel, 405 si no es GET.
 */
import { obtenerDb } from './_lib/db.js'
import { json, metodoNoPermitido, errorInterno } from './_lib/respuestas.js'
import { requerirSesion } from './_lib/auth.js'

export default async function handler(req) {
  if (req.method !== 'GET') return metodoNoPermitido(['GET'])
  try {
    const db = await obtenerDb()
    // SEGURIDAD: sesión verificada en el servidor (ver _lib/auth.js).
    const sesion = await requerirSesion(req, db)
    if (sesion.respuesta) return sesion.respuesta

    return json({ usuario: sesion.admin.usuario })
  } catch (err) {
    return errorInterno(err, 'GET /api/admin-sesion')
  }
}
