/*
 * _lib/cloudinary.js
 *
 * Todo lo que la API hace con Cloudinary (donde viven las fotos).
 *
 * Quién lo usa: cloudinary-firma.js, admin-productos.js (por _lib/fotos.js)
 * y el script de limpieza de fotos huérfanas.
 * Qué ofrece:
 *   - CARPETA: la carpeta de las fotos del proyecto en la cuenta.
 *   - firmarSubida(): los datos firmados para que el panel suba UNA foto
 *     directo a Cloudinary.
 *   - verificarFoto(publicId): comprueba que una foto subida exista, esté en
 *     la carpeta y sea razonable, y devuelve sus datos reales.
 *   - borrarDeCloudinary(publicIds): borra fotos.
 *   - listarFotos(): todas las fotos de la carpeta (para la limpieza).
 *
 * SEGURIDAD: la clave secreta (CLOUDINARY_API_SECRET) solo se usa acá, en el
 * servidor. Nunca llega al navegador: sin ella nadie puede firmar subidas ni
 * borrar fotos de la cuenta.
 */
import { v2 as cloudinary } from 'cloudinary'

/** Carpeta de las fotos de productos en la cuenta (especificación). */
export const CARPETA = 'nacar-atelier/productos'

/** Formatos aceptados al subir. HEIC: el del iPhone (Cloudinary lo convierte al mostrarlo). */
export const FORMATOS = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif']

/**
 * Tamaño máximo de una foto ya subida. El panel la comprime antes (unos 300
 * a 600 KB); si llega algo enorme, es que no pasó por el panel.
 */
export const MAXIMO_BYTES = 10 * 1024 * 1024

/** Cuántos segundos vale una firma (la usa enseguida el panel). */
const VALIDEZ_FIRMA = 10 * 60

/** Configura el SDK con las variables de entorno, o lanza un error si faltan. */
function configurar() {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    throw new Error('Faltan variables de entorno de Cloudinary (CLOUDINARY_*)')
  }
  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
    secure: true,
  })
  return { nube: CLOUDINARY_CLOUD_NAME, clave: CLOUDINARY_API_KEY, secreto: CLOUDINARY_API_SECRET }
}

/**
 * Datos firmados para una subida directa desde el navegador.
 *
 * SEGURIDAD: subidas a la cuenta. Cloudinary solo acepta una subida si viene
 * con una firma calculada con la clave secreta sobre estos mismos
 * parámetros. Como la firma la da la API solo con sesión (ver
 * cloudinary-firma.js), nadie de afuera puede subir fotos a la cuenta. Y
 * como la carpeta y los formatos están DENTRO de lo firmado, el navegador no
 * puede cambiarlos (subir a otra carpeta o un archivo .exe, por ejemplo): la
 * firma dejaría de coincidir.
 */
export function firmarSubida() {
  const { nube, clave, secreto } = configurar()
  const parametros = {
    timestamp: Math.round(Date.now() / 1000),
    folder: CARPETA,
    allowed_formats: FORMATOS.join(','),
  }
  return {
    nube,
    clave,
    ...parametros,
    firma: cloudinary.utils.api_sign_request(parametros, secreto),
    venceEn: VALIDEZ_FIRMA,
  }
}

/**
 * Comprueba una foto que el panel dice haber subido y devuelve sus datos
 * reales { publicId, url, ancho, alto }, o lanza un error con un mensaje
 * para la dueña.
 *
 * SEGURIDAD: no se confía en lo que manda el navegador. La URL, el ancho y el
 * alto se toman de Cloudinary (no del pedido), y se exige que la foto esté en
 * la carpeta del proyecto: nadie puede "colgar" en un producto una foto de
 * otra carpeta o de otra cuenta.
 */
export async function verificarFoto(publicId) {
  configurar()
  if (!publicId.startsWith(`${CARPETA}/`))
    throw new ErrorFoto('La foto no es de la carpeta del proyecto.')

  let recurso
  try {
    recurso = await cloudinary.api.resource(publicId)
  } catch (err) {
    // 404 de Cloudinary: la foto no existe (o se borró).
    if (err?.error?.http_code === 404)
      throw new ErrorFoto('No encontramos una de las fotos. Subila de nuevo.')
    throw err
  }
  if (recurso.resource_type !== 'image')
    throw new ErrorFoto('Uno de los archivos no es una imagen.')
  if (recurso.bytes > MAXIMO_BYTES) throw new ErrorFoto('Una de las fotos es demasiado pesada.')

  return { publicId, url: recurso.secure_url, ancho: recurso.width, alto: recurso.height }
}

/** Error de una foto con un mensaje que se puede mostrar a la dueña (→ 400). */
export class ErrorFoto extends Error {}

/**
 * Borra fotos de Cloudinary. Lanza un error si alguna no se pudo borrar.
 * Una foto que ya no existe ("not found") cuenta como borrada.
 */
export async function borrarDeCloudinary(publicIds) {
  if (publicIds.length === 0) return
  configurar()
  // invalidate: también se borra de la caché de la red de Cloudinary (CDN),
  // así la foto deja de verse enseguida.
  const { deleted } = await cloudinary.api.delete_resources(publicIds, { invalidate: true })
  const fallidas = publicIds.filter((id) => !['deleted', 'not_found'].includes(deleted?.[id]))
  if (fallidas.length) throw new Error(`Cloudinary no borró: ${fallidas.join(', ')}`)
}

/** Todas las fotos de la carpeta del proyecto: [{ publicId, creadaEn }]. */
export async function listarFotos() {
  configurar()
  const fotos = []
  let siguiente
  // La API devuelve de a 500: se piden páginas hasta que no haya más.
  do {
    const pagina = await cloudinary.api.resources({
      type: 'upload',
      prefix: `${CARPETA}/`,
      max_results: 500,
      next_cursor: siguiente,
    })
    for (const r of pagina.resources)
      fotos.push({ publicId: r.public_id, creadaEn: new Date(r.created_at) })
    siguiente = pagina.next_cursor
  } while (siguiente)
  return fotos
}
