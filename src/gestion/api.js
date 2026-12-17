/*
 * gestion/api.js
 *
 * Pedidos del panel a los endpoints admin-*.
 *
 * Quién lo usa: todas las pantallas del panel.
 * Qué ofrece:
 *   - pedirAdmin(ruta, { metodo, cuerpo, avisarVencimiento }): hace el pedido
 *     y devuelve los datos, o lanza un ErrorApi (con `estado` y el mensaje en
 *     español). Con avisarVencimiento: false, un 401 no se toma como sesión
 *     vencida (lo usa el login, donde 401 es "contraseña incorrecta").
 *   - alVencerSesion(funcion): registra qué hacer si la API responde 401
 *     (el panel vuelve a mostrar el login).
 *
 * La cookie de sesión viaja sola (es del mismo sitio y es HttpOnly: este
 * código no la ve ni la toca).
 */
import { ErrorApi } from '../compartido/api.js'

let cuandoVence = () => {}

/** Registra la función que se llama cuando la sesión vence (401). */
export function alVencerSesion(funcion) {
  cuandoVence = funcion
}

/** Pedido a la API del panel. */
export async function pedirAdmin(ruta, { metodo = 'GET', cuerpo, avisarVencimiento = true } = {}) {
  let respuesta
  try {
    respuesta = await fetch(ruta, {
      method: metodo,
      // La cookie de sesión va en los pedidos al mismo sitio.
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        // SEGURIDAD: CSRF. La API exige este encabezado en el panel: un
        // formulario o un link de otro sitio no puede agregarlo (ver _lib/auth.js).
        'X-Requested-With': 'fetch',
        ...(cuerpo !== undefined && { 'Content-Type': 'application/json' }),
      },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    })
  } catch {
    throw new ErrorApi('No pudimos conectarnos. Revisá tu conexión y probá de nuevo.', 0)
  }

  const datos = await respuesta.json().catch(() => null)
  if (!respuesta.ok) {
    // Sesión vencida o cerrada: el panel vuelve al login.
    if (respuesta.status === 401 && avisarVencimiento) cuandoVence()
    throw new ErrorApi(
      datos?.error ?? 'Ocurrió un error. Probá de nuevo en un rato.',
      respuesta.status,
    )
  }
  return datos
}
