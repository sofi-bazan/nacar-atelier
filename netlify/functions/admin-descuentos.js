/*
 * admin-descuentos.js  →  POST /api/admin-descuentos
 *
 * Pone o quita un descuento a uno o varios productos a la vez (por ejemplo,
 * a toda una colección, seleccionándolos en la lista del panel).
 * Exige sesión (ver _lib/admin.js).
 *
 * Recibe (JSON):
 *   { ids: [...], descuento: { porcentaje: 15, hasta: "2026-12-31" } }   poner
 *   { ids: [...], descuento: { porcentaje: 15, hasta: null } }           poner, sin vencimiento
 *   { ids: [...], descuento: null }                                     quitar
 * `hasta` es el último día con descuento: vale hasta las 23:59 de ese día
 * (hora de Argentina) y después deja de aplicarse solo.
 *
 * Devuelve: 200 { actualizados }, 400 si los datos no son válidos, si la
 * fecha ya pasó o si algún producto no existe.
 *
 * El precio final no se guarda: se calcula en cada consulta (ver
 * _lib/precios.js), redondeado a la centena.
 */
import { ObjectId } from 'mongodb'
import { json, datosInvalidos } from './_lib/respuestas.js'
import { crearHandlerAdmin } from './_lib/admin.js'
import { leerYValidar, esquemaDescuentos } from './_lib/validacion.js'
import { finDelDia } from './_lib/productos.js'

/** POST: aplica (o quita) el descuento a todos los productos de la lista. */
async function aplicar({ req, db }) {
  const cuerpo = await leerYValidar(req, esquemaDescuentos)
  if (cuerpo.respuesta) return cuerpo.respuesta
  const ids = cuerpo.datos.ids.map((texto) => new ObjectId(texto))

  let descuento = null
  if (cuerpo.datos.descuento) {
    const { porcentaje, hasta } = cuerpo.datos.descuento
    let fin = null
    if (hasta) {
      fin = finDelDia(hasta)
      if (!fin) return datosInvalidos('La fecha de fin no existe.')
      if (fin <= new Date()) return datosInvalidos('La fecha de fin ya pasó.')
    }
    descuento = { porcentaje, hasta: fin }
  }

  // Todos o ninguno: si un id no existe (por ejemplo, un producto que se
  // eliminó en otra pestaña), no se aplica a medias.
  const existentes = await db.collection('productos').countDocuments({ _id: { $in: ids } })
  if (existentes !== ids.length) return datosInvalidos('Alguno de los productos no existe.')

  // matchedCount y no modifiedCount: un producto que ya tenía ese mismo
  // descuento también cuenta como "con descuento aplicado".
  const { matchedCount } = await db
    .collection('productos')
    .updateMany({ _id: { $in: ids } }, { $set: { descuento, actualizadoEn: new Date() } })
  return json({ actualizados: matchedCount })
}

export default crearHandlerAdmin({ POST: aplicar })
