/*
 * cloudinary-firma.js  →  POST /api/cloudinary-firma
 *
 * Da la firma para que el panel suba UNA foto directo a Cloudinary (sin
 * pasar por las funciones de Netlify, que tienen límite de tamaño y de
 * tiempo). Exige sesión (ver _lib/admin.js).
 *
 * Recibe: nada.
 * Devuelve: 200 { nube, clave, timestamp, folder, allowed_formats, firma, venceEn }
 *   - nube y clave (api_key) son públicas: van en la URL y en el formulario
 *     de la subida. La clave SECRETA nunca sale del servidor.
 *
 * Cómo la usa el panel: manda la foto a
 *   https://api.cloudinary.com/v1_1/<nube>/image/upload
 * con api_key, timestamp, folder, allowed_formats y signature. Cloudinary
 * recalcula la firma con la clave secreta y, si no coincide, rechaza la subida.
 */
import { json } from './_lib/respuestas.js'
import { crearHandlerAdmin } from './_lib/admin.js'
import { firmarSubida } from './_lib/cloudinary.js'

// SEGURIDAD: subidas a la cuenta de Cloudinary. Es POST (no GET) y pasa por
// crearHandlerAdmin: sin sesión de la administradora no hay firma, y sin
// firma Cloudinary no acepta la subida.
export default crearHandlerAdmin({
  POST: async () => json(firmarSubida()),
})
