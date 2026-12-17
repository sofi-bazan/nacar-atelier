/*
 * admin-logout.js  →  POST /api/admin-logout
 *
 * Cierra la sesión: le pide al navegador que borre la cookie.
 *
 * Quién lo usa: el botón "Salir" del panel.
 * Recibe: nada.
 * Devuelve: 200 { ok: true } con la cookie vencida, 405 si no es POST.
 *
 * Es POST y no GET a propósito: un GET se puede disparar con una simple
 * imagen (<img src="/api/admin-logout">) desde cualquier sitio.
 *
 * No exige sesión: si la cookie ya no sirve, borrarla igual es correcto. Y
 * lo peor que podría hacer otro sitio con este endpoint es cerrarle la
 * sesión a la dueña, que vuelve a entrar y listo.
 *
 * Nota: borrar la cookie cierra la sesión en ESE navegador. Para cerrar las
 * sesiones de todos los dispositivos, hay que cambiar la contraseña.
 */
import { json, metodoNoPermitido } from './_lib/respuestas.js'
import { cookieBorrada } from './_lib/auth.js'

export default async function handler(req) {
  if (req.method !== 'POST') return metodoNoPermitido(['POST'])
  return json({ ok: true }, 200, { 'Set-Cookie': cookieBorrada() })
}
