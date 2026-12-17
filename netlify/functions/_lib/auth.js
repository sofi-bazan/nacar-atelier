/*
 * _lib/auth.js
 *
 * Todo lo de la autenticación de la administradora: contraseñas, token de
 * sesión, cookie y verificación de cada pedido al panel.
 *
 * Quién lo usa: los endpoints admin-* y el script crear-admin.
 * Qué ofrece:
 *   - hashearPassword / verificarPassword: bcrypt (costo 12).
 *   - HASH_SENUELO: hash de relleno para que el login tarde lo mismo exista o
 *     no el usuario.
 *   - crearToken / verificarToken: el JWT de la sesión.
 *   - cookieSesion / cookieBorrada / leerCookie: la cookie que lo transporta.
 *   - urlSitio / verificarPedidoDelPanel: protección contra CSRF.
 *   - requerirSesion(req, db): la primera línea de cada endpoint admin-*.
 *
 * Cómo funciona la sesión:
 *   1. La dueña se loguea → el servidor firma un JWT con su id y lo manda en
 *      una cookie HttpOnly.
 *   2. El navegador manda esa cookie sola en cada pedido a /api/.
 *   3. Cada endpoint admin-* verifica la firma, el vencimiento y que la
 *      versión de sesión siga siendo la actual.
 */
import { createHash } from 'node:crypto'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { ObjectId } from 'mongodb'
import { error } from './respuestas.js'
import { esObjectIdValido } from './validacion.js'

// --- Contraseñas -------------------------------------------------------------

/**
 * SEGURIDAD: costo de bcrypt. Cada +1 duplica el tiempo de cálculo. Con 12,
 * un hash tarda unos 0,5 s: imperceptible para la dueña al loguearse, pero
 * si alguien robara la base, probar millones de contraseñas contra cada hash
 * le llevaría años.
 */
export const COSTO_BCRYPT = 12

/**
 * SEGURIDAD: hash señuelo (de una contraseña aleatoria que nadie conoce).
 * Si el usuario no existe, el login igual compara la contraseña contra este
 * hash. Así tarda lo mismo (≈0,5 s) exista o no el usuario, y nadie puede
 * descubrir qué usuarios existen midiendo el tiempo de respuesta (ataque de
 * "timing").
 */
export const HASH_SENUELO = '$2b$12$5tgT5hAVmPHKIF48e7rQK.qscteV9yRWgfXkeeFocVdIfX5IaQGeq'

/**
 * SEGURIDAD: las contraseñas nunca se guardan: se guarda su hash de bcrypt,
 * que no se puede "deshacer". bcrypt además agrega una "sal" aleatoria, así
 * dos contraseñas iguales dan hashes distintos.
 */
export function hashearPassword(password) {
  return bcrypt.hash(password, COSTO_BCRYPT)
}

/** Compara una contraseña con un hash. Devuelve true o false. */
export function verificarPassword(password, hash) {
  return bcrypt.compare(password, hash)
}

/** Hash SHA-256 en hexadecimal (para guardar tokens de recuperación). */
export function sha256(texto) {
  return createHash('sha256').update(texto).digest('hex')
}

// --- Token de sesión (JWT) ---------------------------------------------------

/** Duración de la sesión: 8 horas (en segundos). */
export const DURACION_SESION = 8 * 60 * 60

const OPCIONES_JWT = { issuer: 'nacar-atelier', audience: 'panel' }

/** Devuelve la clave para firmar los tokens, o lanza un error si falta. */
function secreto() {
  const clave = process.env.JWT_SECRET
  // SEGURIDAD: una clave corta se puede adivinar por fuerza bruta, y con
  // ella cualquiera podría fabricar una sesión de administradora.
  if (!clave || clave.length < 32) {
    throw new Error('JWT_SECRET falta o es demasiado corta (mínimo 32 caracteres)')
  }
  return clave
}

/**
 * Firma el token de sesión de una administradora.
 * Guarda su id (`sub`) y su versión de sesión (`v`). No guarda la
 * contraseña ni nada privado: un JWT se puede leer (no está cifrado), solo
 * que no se puede modificar sin invalidar la firma.
 */
export function crearToken(admin) {
  return jwt.sign({ v: admin.versionSesion }, secreto(), {
    ...OPCIONES_JWT,
    subject: String(admin._id),
    expiresIn: DURACION_SESION,
    algorithm: 'HS256',
  })
}

/** Verifica un token. Devuelve su contenido, o null si no es válido o venció. */
export function verificarToken(token) {
  try {
    return jwt.verify(token, secreto(), {
      ...OPCIONES_JWT,
      // SEGURIDAD: se acepta solo HS256. Sin esta lista, un atacante podría
      // mandar un token con "alg: none" (sin firma) o con otro algoritmo para
      // intentar que se acepte sin conocer la clave.
      algorithms: ['HS256'],
    })
  } catch {
    return null
  }
}

// --- Cookie ------------------------------------------------------------------

export const NOMBRE_COOKIE = 'nacar_sesion'

/**
 * Arma el encabezado Set-Cookie con el token.
 *
 * SEGURIDAD: robo de la sesión.
 *   - HttpOnly: JavaScript no puede leer la cookie. Si alguien lograra
 *     inyectar un script (XSS), igual no podría robarse la sesión.
 *   - Secure: solo viaja por HTTPS (los navegadores aceptan localhost).
 *   - SameSite=Strict: el navegador no la manda en pedidos que empiezan en
 *     otro sitio. Es la primera barrera contra CSRF.
 *   - Path=/: vale para todo el sitio (la API está en /api).
 *   - Max-Age: vence a las 8 horas, igual que el token.
 */
export function cookieSesion(token) {
  return `${NOMBRE_COOKIE}=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${DURACION_SESION}`
}

/** Set-Cookie que borra la sesión (misma cookie, vencida). */
export function cookieBorrada() {
  return `${NOMBRE_COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`
}

/** Lee una cookie del encabezado Cookie del pedido. Devuelve null si no está. */
export function leerCookie(req, nombre) {
  const encabezado = req.headers.get('cookie') ?? ''
  for (const parte of encabezado.split(';')) {
    const [clave, ...resto] = parte.trim().split('=')
    if (clave === nombre) return resto.join('=') || null
  }
  return null
}

// --- CSRF --------------------------------------------------------------------

/** Origen de la tienda (por ejemplo "https://nacaratelier.com.ar"), o null si falta. */
export function urlSitio() {
  try {
    return new URL(process.env.URL_SITIO).origin
  } catch {
    return null
  }
}

/**
 * Verifica que el pedido venga del propio panel. Devuelve null si está todo
 * bien, o una respuesta 403 si no.
 *
 * SEGURIDAD: CSRF ("falsificación de pedidos entre sitios"). Un sitio
 * malicioso podría intentar que el navegador de la dueña, con su sesión
 * abierta, mande un pedido al panel (por ejemplo, borrar productos).
 * Además de SameSite=Strict, se exige:
 *   - El encabezado X-Requested-With: un formulario o un link de otro sitio
 *     no pueden agregar encabezados propios, y un fetch() desde otro sitio
 *     que lo intente necesita permiso CORS, que esta API nunca da.
 *   - Que el origen (Origin), si el navegador lo manda, sea el de la tienda.
 */
export function verificarPedidoDelPanel(req) {
  if (!req.headers.get('x-requested-with')) {
    return error(403, 'Pedido no permitido.')
  }
  const origen = req.headers.get('origin')
  if (origen) {
    const permitido = urlSitio()
    if (!permitido) {
      // Error de configuración: se rechaza todo hasta que se cargue URL_SITIO.
      console.error('[auth] Falta URL_SITIO: no se puede verificar el origen.')
      return error(403, 'Pedido no permitido.')
    }
    if (origen !== permitido) return error(403, 'Pedido no permitido.')
  }
  return null
}

// --- Verificación de la sesión -----------------------------------------------

/** 401 que además borra la cookie (si había una, ya no sirve). */
function noAutorizado() {
  const respuesta = error(401, 'Tu sesión venció. Volvé a ingresar.')
  respuesta.headers.set('Set-Cookie', cookieBorrada())
  return respuesta
}

/**
 * Primera línea de cada endpoint admin-*.
 * Devuelve { admin } si la sesión es válida y el pedido viene del panel, o
 * { respuesta } con el 401 o 403 para devolver tal cual.
 *
 *   const sesion = await requerirSesion(req, db)
 *   if (sesion.respuesta) return sesion.respuesta
 *
 * SEGURIDAD: endpoints de administración sin protección. La verificación se
 * hace SIEMPRE en el servidor; que el panel esté en una ruta escondida no
 * protege nada.
 */
export async function requerirSesion(req, db) {
  // 1. ¿Hay un token válido (firma correcta y no vencido)?
  const datos = verificarToken(leerCookie(req, NOMBRE_COOKIE) ?? '')
  if (!datos || !esObjectIdValido(datos.sub)) return { respuesta: noAutorizado() }

  // 2. ¿La administradora existe y la sesión es de su versión actual?
  // SEGURIDAD: al cambiar o recuperar la contraseña, versionSesion sube y
  // todos los tokens anteriores dejan de valer, aunque no hayan vencido. Si
  // alguien había entrado con la contraseña vieja, queda afuera.
  const admin = await db.collection('admins').findOne({ _id: new ObjectId(datos.sub) })
  if (!admin || admin.versionSesion !== datos.v) return { respuesta: noAutorizado() }

  // 3. ¿El pedido viene del panel? (CSRF)
  const rechazo = verificarPedidoDelPanel(req)
  if (rechazo) return { respuesta: rechazo }

  return { admin }
}
