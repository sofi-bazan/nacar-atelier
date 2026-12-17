/*
 * admin-password.js  →  POST /api/admin-password
 *
 * Cambio de contraseña desde el panel (pide la actual).
 *
 * Quién lo usa: la pantalla "Cambiar contraseña" del panel.
 * Recibe (JSON): { actual, nueva }  +  la cookie de sesión.
 * Devuelve:
 *   200 { ok: true } + una cookie de sesión nueva
 *   400 si falta algo, la nueva no cumple las reglas o la actual es incorrecta
 *   401 sin sesión válida, 403 si no viene del panel
 *   429 si se equivocó 5 veces con la contraseña actual en 15 minutos
 *   405 si no es POST
 *
 * Al cambiar la contraseña se cierran TODAS las demás sesiones abiertas (en
 * otros dispositivos). La de este navegador sigue, porque se le manda una
 * cookie nueva.
 */
import { obtenerDb } from './_lib/db.js'
import { json, datosInvalidos, metodoNoPermitido, errorInterno } from './_lib/respuestas.js'
import { leerCuerpoJson, validar, esquemaCambioPassword } from './_lib/validacion.js'
import {
  requerirSesion,
  verificarPassword,
  hashearPassword,
  crearToken,
  cookieSesion,
} from './_lib/auth.js'
import {
  obtenerIp,
  superoLimite,
  registrarIntento,
  demasiadosIntentos,
} from './_lib/limite-intentos.js'

export default async function handler(req, context) {
  if (req.method !== 'POST') return metodoNoPermitido(['POST'])

  try {
    const db = await obtenerDb()
    // SEGURIDAD: sesión verificada en el servidor, antes de leer nada más.
    const sesion = await requerirSesion(req, db)
    if (sesion.respuesta) return sesion.respuesta
    const { admin } = sesion

    const cuerpo = await leerCuerpoJson(req)
    if (!cuerpo.ok) return datosInvalidos(cuerpo.mensaje)
    const validacion = validar(esquemaCambioPassword, cuerpo.datos)
    if (!validacion.ok) return datosInvalidos(validacion.mensaje)
    const { actual, nueva } = validacion.datos

    // SEGURIDAD: si alguien usara una sesión robada (por ejemplo, una
    // compu que quedó abierta), no puede adivinar la contraseña actual
    // probando sin límite: comparte el límite con el login.
    const ip = obtenerIp(context)
    if (await superoLimite(db, 'login', ip, admin.usuario)) return demasiadosIntentos('login')

    // SEGURIDAD: pedir la contraseña actual evita que alguien con acceso a
    // una sesión abierta la cambie y deje afuera a la dueña.
    if (!(await verificarPassword(actual, admin.hashPassword))) {
      await registrarIntento(db, 'login', ip, admin.usuario)
      return datosInvalidos('La contraseña actual no es correcta.')
    }
    if (nueva === actual) return datosInvalidos('La contraseña nueva tiene que ser distinta.')

    const actualizado = await db.collection('admins').findOneAndUpdate(
      { _id: admin._id },
      {
        $set: {
          hashPassword: await hashearPassword(nueva),
          recuperacion: null,
          actualizadoEn: new Date(),
        },
        // SEGURIDAD: sube la versión de sesión → todos los tokens anteriores
        // dejan de valer (ver requerirSesion en _lib/auth.js).
        $inc: { versionSesion: 1 },
      },
      { returnDocument: 'after' },
    )

    return json({ ok: true }, 200, { 'Set-Cookie': cookieSesion(crearToken(actualizado)) })
  } catch (err) {
    return errorInterno(err, 'POST /api/admin-password')
  }
}
