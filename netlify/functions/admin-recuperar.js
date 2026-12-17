/*
 * admin-recuperar.js  →  POST /api/admin-recuperar
 *
 * Recuperación de contraseña por mail ("Olvidé mi contraseña"). Dos pasos:
 *
 * 1. { accion: 'solicitar', usuario }
 *    Si el usuario existe, genera un link de un solo uso que vence en 30
 *    minutos y lo manda al mail de la marca (MAIL_RECUPERACION).
 *    Responde SIEMPRE lo mismo (200), exista o no el usuario.
 *
 * 2. { accion: 'restablecer', token, nueva }
 *    Con el token del link, guarda la contraseña nueva y cierra todas las
 *    sesiones abiertas. Responde 200, o 400 si el link no sirve.
 *
 * Quién lo usa: las pantallas "Olvidé mi contraseña" y "Elegí una contraseña
 * nueva" del panel. No exige sesión (justamente, no se puede entrar).
 * Otros códigos: 429 con más de 3 pedidos de mail en 15 minutos desde la
 * misma IP, 405 si no es POST.
 */
import { randomBytes } from 'node:crypto'
import { obtenerDb } from './_lib/db.js'
import { json, datosInvalidos, metodoNoPermitido, errorInterno } from './_lib/respuestas.js'
import { leerCuerpoJson, validar, esquemaRecuperar } from './_lib/validacion.js'
import { hashearPassword, sha256, urlSitio } from './_lib/auth.js'
import {
  obtenerIp,
  superoLimite,
  registrarIntento,
  borrarIntentos,
  demasiadosIntentos,
} from './_lib/limite-intentos.js'
import { enviarMailRecuperacion } from './_lib/mail.js'

/** Minutos de validez del link. */
const MINUTOS_VALIDEZ = 30

const RESPUESTA_SOLICITUD =
  'Si el usuario existe, te mandamos un mail a la casilla de la marca con un link para elegir una contraseña nueva. Revisá también el spam.'

export default async function handler(req, context) {
  if (req.method !== 'POST') return metodoNoPermitido(['POST'])

  const cuerpo = await leerCuerpoJson(req)
  if (!cuerpo.ok) return datosInvalidos(cuerpo.mensaje)
  const validacion = validar(esquemaRecuperar, cuerpo.datos)
  if (!validacion.ok) return datosInvalidos(validacion.mensaje)
  const datos = validacion.datos

  try {
    const db = await obtenerDb()
    return datos.accion === 'solicitar'
      ? await solicitar(db, datos.usuario, context)
      : await restablecer(db, datos.token, datos.nueva)
  } catch (err) {
    return errorInterno(err, `POST /api/admin-recuperar (${datos.accion})`)
  }
}

/** Paso 1: genera el token y manda el mail. */
async function solicitar(db, usuario, context) {
  // SEGURIDAD: límite de pedidos por IP, para que nadie llene de mails la
  // casilla de la marca. Se cuenta por IP sin importar el usuario, así el
  // 429 no revela si el usuario existe.
  const ip = obtenerIp(context)
  if (await superoLimite(db, 'recuperacion', ip)) return demasiadosIntentos('recuperacion')
  await registrarIntento(db, 'recuperacion', ip)

  const admin = await db.collection('admins').findOne({ usuario })
  if (admin) {
    // SEGURIDAD: token de 32 bytes aleatorios (criptográficamente seguros):
    // imposible de adivinar. En la base se guarda solo su HASH: si alguien
    // leyera la base, no podría usar el link.
    const token = randomBytes(32).toString('base64url')
    await db.collection('admins').updateOne(
      { _id: admin._id },
      {
        $set: {
          // Un pedido nuevo reemplaza al anterior: solo vale el último link.
          recuperacion: {
            tokenHash: sha256(token),
            vence: new Date(Date.now() + MINUTOS_VALIDEZ * 60 * 1000),
          },
          actualizadoEn: new Date(),
        },
      },
    )

    const sitio = urlSitio()
    if (!sitio) throw new Error('Falta URL_SITIO para armar el link de recuperación')
    // SEGURIDAD: el token va después de "#" (el "fragmento" de la URL). El
    // navegador nunca manda el fragmento al servidor: no queda en los logs
    // de Netlify ni viaja en el encabezado Referer a otros sitios.
    const enlace = `${sitio}/gestion/recuperar#token=${token}`

    // SEGURIDAD: el mail se manda "en segundo plano" (waitUntil) y la
    // respuesta sale sin esperarlo. Si se esperara, la respuesta tardaría
    // más cuando el usuario existe, y midiendo el tiempo se podría averiguar
    // qué usuarios existen. Si el envío falla, el error va al log.
    // Promise.resolve().then(...) atrapa también los errores que se lancen
    // ANTES de que el envío devuelva su promesa (por ejemplo, si faltan las
    // variables de Resend): si no, saldría un 500 que delataría que el
    // usuario existe.
    const envio = Promise.resolve()
      .then(() => enviarMailRecuperacion(enlace))
      .catch((err) => console.error('[admin-recuperar] No se pudo enviar el mail:', err))
    if (context?.waitUntil) context.waitUntil(envio)
    else await envio
  }

  // SEGURIDAD: la misma respuesta exista o no el usuario, para no revelar
  // qué cuentas existen.
  return json({ mensaje: RESPUESTA_SOLICITUD })
}

/** Paso 2: valida el token y guarda la contraseña nueva. */
async function restablecer(db, token, nueva) {
  const admin = await db.collection('admins').findOne({ 'recuperacion.tokenHash': sha256(token) })
  if (!admin || admin.recuperacion.vence <= new Date()) {
    return datosInvalidos('El link no es válido o ya venció. Pedí uno nuevo.')
  }

  await db.collection('admins').updateOne(
    { _id: admin._id },
    {
      $set: {
        hashPassword: await hashearPassword(nueva),
        // SEGURIDAD: el link sirve una sola vez: se borra al usarlo.
        recuperacion: null,
        actualizadoEn: new Date(),
      },
      // SEGURIDAD: cierra todas las sesiones abiertas (por si alguien había
      // entrado con la contraseña vieja).
      $inc: { versionSesion: 1 },
    },
  )
  // Si había quedado bloqueada por intentos fallidos, se desbloquea.
  await borrarIntentos(db, 'login', undefined, admin.usuario)

  return json({ mensaje: 'Listo: ya podés ingresar con tu contraseña nueva.' })
}
