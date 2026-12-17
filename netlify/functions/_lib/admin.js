/*
 * _lib/admin.js
 *
 * Armado de los endpoints de administración (admin-productos, admin-stock,
 * etc.), para que todos funcionen igual y ninguno se olvide de la seguridad.
 *
 * Quién lo usa: los endpoints admin-* de gestión (etapa 4 en adelante).
 * Qué ofrece:
 *   - crearHandlerAdmin({ GET, POST, ... }): devuelve el handler de Netlify.
 *     Cada método recibe { req, db, admin, context } y devuelve un Response.
 *   - leerId(req): el ?id= de la URL, validado y convertido a ObjectId.
 *
 * Uso:
 *   export default crearHandlerAdmin({
 *     GET: async ({ db }) => json(await db.collection('x').find().toArray()),
 *   })
 */
import { ObjectId } from 'mongodb'
import { obtenerDb } from './db.js'
import { datosInvalidos, metodoNoPermitido, errorInterno } from './respuestas.js'
import { requerirSesion } from './auth.js'
import { esObjectIdValido } from './validacion.js'

/**
 * Crea el handler de un endpoint de administración a partir de una función
 * por método HTTP.
 *
 * SEGURIDAD: endpoints de administración sin protección. La verificación de
 * sesión y de origen (CSRF) está acá, ANTES de llamar a cualquier función
 * del endpoint. Así es imposible escribir un endpoint admin nuevo y olvidarse
 * de protegerlo: si se arma con crearHandlerAdmin, ya viene protegido.
 */
export function crearHandlerAdmin(metodos) {
  return async function handler(req, context) {
    const accion = metodos[req.method]
    if (!accion) return metodoNoPermitido(Object.keys(metodos))

    try {
      const db = await obtenerDb()
      const sesion = await requerirSesion(req, db)
      if (sesion.respuesta) return sesion.respuesta

      return await accion({ req, db, admin: sesion.admin, context })
    } catch (err) {
      return errorInterno(err, `${req.method} ${new URL(req.url).pathname}`)
    }
  }
}

/**
 * Lee el ?id= de la URL.
 * Devuelve { id } (un ObjectId) o { respuesta } con un 400 para devolver.
 *
 * SEGURIDAD: inyección NoSQL. Solo pasa un id con el formato exacto de
 * MongoDB (24 caracteres hexadecimales).
 */
export function leerId(req) {
  const id = new URL(req.url).searchParams.get('id')
  if (!esObjectIdValido(id)) return { respuesta: datosInvalidos('Falta el id o no es válido.') }
  return { id: new ObjectId(id) }
}
