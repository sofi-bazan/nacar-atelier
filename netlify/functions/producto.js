/*
 * producto.js  →  GET /api/producto?slug=collar-de-agata-natural
 *
 * Ficha de un producto: todos sus datos públicos, con la descripción y la
 * ficha completa de su material.
 *
 * Quién lo usa: la página de producto de la tienda (/producto/:slug).
 * Recibe: `slug` en la URL.
 * Devuelve: 200 con el producto (ver productoDetalle en _lib/catalogo.js),
 * 400 si el slug no tiene un formato válido, 404 si no existe o es un
 * borrador, 405 si no es GET.
 *
 * Por qué ?slug= y no /api/producto/slug: la redirección /api/* de
 * netlify.toml manda todo a /.netlify/functions/<nombre>, y con un parámetro
 * en la URL no hace falta ninguna regla extra.
 */
import { obtenerDb } from './_lib/db.js'
import {
  json,
  datosInvalidos,
  noEncontrado,
  metodoNoPermitido,
  errorInterno,
} from './_lib/respuestas.js'
import { validar, leerParametros, esquemaSlug } from './_lib/validacion.js'
import { leerReferencias, leerConfiguracion, productoDetalle } from './_lib/catalogo.js'

export default async function handler(req) {
  if (req.method !== 'GET') return metodoNoPermitido(['GET'])

  // SEGURIDAD: inyección NoSQL. El slug tiene que ser un texto con formato de
  // slug (minúsculas, números y guiones) antes de usarse en la consulta.
  const validacion = validar(esquemaSlug, leerParametros(req.url, ['slug']))
  if (!validacion.ok) return datosInvalidos(validacion.mensaje)

  try {
    const db = await obtenerDb()
    // SEGURIDAD: solo productos publicados. Un borrador responde 404, igual
    // que uno que no existe, para no revelar que está cargado.
    const doc = await db
      .collection('productos')
      .findOne({ slug: validacion.datos.slug, estado: 'publicado' })
    if (!doc) return noEncontrado('No encontramos esta pieza.')

    const [referencias, configuracion] = await Promise.all([
      leerReferencias(db),
      leerConfiguracion(db),
    ])
    return json(productoDetalle(doc, referencias, configuracion.umbralUltimasUnidades, new Date()))
  } catch (err) {
    return errorInterno(err, 'GET /api/producto')
  }
}
