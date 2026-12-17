/*
 * _lib/limite-intentos.js
 *
 * Límite de intentos: cuenta los intentos fallidos (o los pedidos de mail)
 * de una IP en los últimos 15 minutos, en la colección `intentosLogin`.
 *
 * Quién lo usa: admin-login, admin-password y admin-recuperar.
 * Qué ofrece:
 *   - obtenerIp(context): la IP de quien hace el pedido.
 *   - superoLimite / registrarIntento / borrarIntentos.
 *   - demasiadosIntentos(): la respuesta 429.
 *
 * SEGURIDAD: fuerza bruta. Sin límite, un programa podría probar miles de
 * contraseñas por minuto. Con 5 intentos cada 15 minutos, probar un
 * diccionario de 10.000 contraseñas comunes le llevaría más de 20 días a
 * cada IP. Para el mail de recuperación, el límite evita que alguien llene
 * de mails la casilla de la marca.
 */
import { json } from './respuestas.js'

/** Máximo de intentos por ventana de tiempo, según el tipo. */
export const LIMITES = {
  login: { maximo: 5, minutos: 15 },
  recuperacion: { maximo: 3, minutos: 15 },
}

/**
 * IP de quien hace el pedido.
 *
 * SEGURIDAD: se usa la IP que da Netlify (context.ip), que sale de la
 * conexión real. NO se usa el encabezado X-Forwarded-For, porque lo puede
 * escribir cualquiera: un atacante mandaría una IP distinta en cada intento
 * y el límite no serviría.
 */
export function obtenerIp(context) {
  return context?.ip ? String(context.ip).slice(0, 64) : 'desconocida'
}

/** Filtro de los intentos que cuentan: mismo tipo, IP (y usuario, si se pasa) y recientes. */
function filtro(tipo, ip, usuario) {
  const desde = new Date(Date.now() - LIMITES[tipo].minutos * 60 * 1000)
  return {
    tipo,
    ip,
    ...(usuario !== undefined && { usuario }),
    // El índice TTL borra los viejos, pero Mongo lo revisa una vez por
    // minuto: este filtro hace que el conteo sea exacto igual.
    creadoEn: { $gte: desde },
  }
}

/** true si ya se llegó al máximo de intentos permitidos. */
export async function superoLimite(db, tipo, ip, usuario) {
  const cantidad = await db.collection('intentosLogin').countDocuments(filtro(tipo, ip, usuario))
  return cantidad >= LIMITES[tipo].maximo
}

/** Anota un intento. */
export async function registrarIntento(db, tipo, ip, usuario) {
  await db.collection('intentosLogin').insertOne({
    tipo,
    ip,
    ...(usuario !== undefined && { usuario }),
    creadoEn: new Date(),
  })
}

/** Borra los intentos (por ejemplo, después de un login correcto). */
export async function borrarIntentos(db, tipo, ip, usuario) {
  await db.collection('intentosLogin').deleteMany({
    tipo,
    ...(ip !== undefined && { ip }),
    ...(usuario !== undefined && { usuario }),
  })
}

/** 429: demasiados intentos. Retry-After dice en cuántos segundos reintentar. */
export function demasiadosIntentos(tipo) {
  const { minutos } = LIMITES[tipo]
  return json({ error: `Demasiados intentos. Esperá ${minutos} minutos y probá de nuevo.` }, 429, {
    'Retry-After': String(minutos * 60),
  })
}
