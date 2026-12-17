/*
 * admin-login.js  →  POST /api/admin-login
 *
 * Login de la administradora.
 *
 * Quién lo usa: el formulario de login del panel (/gestion).
 * Recibe (JSON): { usuario, password }
 * Devuelve:
 *   200 { usuario } + la cookie de sesión (Set-Cookie)
 *   400 si el pedido no es válido
 *   401 si el usuario o la contraseña son incorrectos (mismo mensaje en los dos casos)
 *   429 si hubo 5 intentos fallidos en los últimos 15 minutos
 *   405 si no es POST
 */
import { obtenerDb } from './_lib/db.js'
import { json, error, datosInvalidos, metodoNoPermitido, errorInterno } from './_lib/respuestas.js'
import { leerCuerpoJson, validar, esquemaLogin } from './_lib/validacion.js'
import { verificarPassword, HASH_SENUELO, crearToken, cookieSesion } from './_lib/auth.js'
import {
  obtenerIp,
  superoLimite,
  registrarIntento,
  borrarIntentos,
  demasiadosIntentos,
} from './_lib/limite-intentos.js'

// SEGURIDAD: el mismo mensaje si el usuario no existe o si la contraseña está
// mal. Si fueran distintos, un atacante podría averiguar primero qué usuarios
// existen y después concentrarse en sus contraseñas.
const CREDENCIALES_INCORRECTAS = 'Usuario o contraseña incorrectos.'

export default async function handler(req, context) {
  if (req.method !== 'POST') return metodoNoPermitido(['POST'])

  const cuerpo = await leerCuerpoJson(req)
  if (!cuerpo.ok) return datosInvalidos(cuerpo.mensaje)

  // SEGURIDAD: inyección NoSQL. { "usuario": { "$ne": null } } se rechaza
  // acá con 400: usuario tiene que ser un texto.
  const validacion = validar(esquemaLogin, cuerpo.datos)
  if (!validacion.ok) return datosInvalidos(validacion.mensaje)
  const { usuario, password } = validacion.datos

  try {
    const db = await obtenerDb()
    const ip = obtenerIp(context)

    // SEGURIDAD: fuerza bruta. Se chequea ANTES de mirar la contraseña: con
    // 5 fallos, ni la contraseña correcta entra hasta que pasen 15 minutos.
    if (await superoLimite(db, 'login', ip, usuario)) return demasiadosIntentos('login')

    const admin = await db.collection('admins').findOne({ usuario })
    // SEGURIDAD: si el usuario no existe, se compara igual contra un hash
    // señuelo, para que la respuesta tarde lo mismo (ver HASH_SENUELO).
    const passwordCorrecta = await verificarPassword(password, admin?.hashPassword ?? HASH_SENUELO)

    if (!admin || !passwordCorrecta) {
      await registrarIntento(db, 'login', ip, usuario)
      return error(401, CREDENCIALES_INCORRECTAS)
    }

    // Login correcto: se olvidan los intentos fallidos de esta IP y usuario.
    await borrarIntentos(db, 'login', ip, usuario)
    return json({ usuario: admin.usuario }, 200, { 'Set-Cookie': cookieSesion(crearToken(admin)) })
  } catch (err) {
    return errorInterno(err, 'POST /api/admin-login')
  }
}
