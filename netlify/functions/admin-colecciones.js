/*
 * admin-colecciones.js  →  /api/admin-colecciones
 *
 * Gestión de colecciones (Colección Dorado, Naturaleza, etc.).
 * Exige sesión (ver _lib/admin.js).
 *
 *   GET    /api/admin-colecciones          todas, en orden, con cuántos productos tiene cada una
 *   POST   /api/admin-colecciones          crear { nombre, descripcion? } (va al final)
 *   PATCH  /api/admin-colecciones?id=...   editar nombre o descripción
 *   PUT    /api/admin-colecciones          reordenar { orden: [todas las ids, en orden] }
 *   DELETE /api/admin-colecciones?id=...   eliminar (sus productos quedan sin colección)
 *
 * Devuelve: la colección (o la lista), o { error } con 400, 404 o 409.
 *
 * El slug se genera al crear la colección y queda fijo aunque cambie el
 * nombre: es parte de los links del catálogo (?coleccion=naturaleza) que se
 * pueden haber compartido.
 */
import { ObjectId } from 'mongodb'
import { json, error, datosInvalidos, noEncontrado } from './_lib/respuestas.js'
import { crearHandlerAdmin, leerId } from './_lib/admin.js'
import {
  leerYValidar,
  esquemaColeccionNueva,
  esquemaCambiosColeccion,
  esquemaOrdenColecciones,
} from './_lib/validacion.js'
import { coleccionPublica } from './_lib/catalogo.js'
import { generarSlug } from './_lib/slug.js'

/** Cuántos productos tiene cada colección (Map id → cantidad). */
async function contarProductos(db) {
  const grupos = await db
    .collection('productos')
    .aggregate([
      { $match: { coleccionId: { $ne: null } } },
      { $group: { _id: '$coleccionId', cantidad: { $sum: 1 } } },
    ])
    .toArray()
  return new Map(grupos.map((g) => [String(g._id), g.cantidad]))
}

/** Lista con la cantidad de productos de cada una. */
async function listaCompleta(db) {
  const [colecciones, cantidades] = await Promise.all([
    db.collection('colecciones').find().sort({ orden: 1 }).toArray(),
    contarProductos(db),
  ])
  return colecciones.map((c) => ({
    ...coleccionPublica(c),
    cantidadProductos: cantidades.get(String(c._id)) ?? 0,
  }))
}

/** GET: todas las colecciones. */
async function listar({ db }) {
  return json(await listaCompleta(db))
}

/** POST: crea una colección al final de la lista. */
async function crear({ req, db }) {
  const cuerpo = await leerYValidar(req, esquemaColeccionNueva)
  if (cuerpo.respuesta) return cuerpo.respuesta
  const { nombre, descripcion = '' } = cuerpo.datos

  const slug = generarSlug(nombre)
  if (!slug) return datosInvalidos('El nombre tiene que tener letras o números.')
  const ultima = await db.collection('colecciones').find().sort({ orden: -1 }).limit(1).toArray()
  const doc = { nombre, slug, descripcion, orden: (ultima[0]?.orden ?? 0) + 1 }

  try {
    const { insertedId } = await db.collection('colecciones').insertOne(doc)
    return json(coleccionPublica({ _id: insertedId, ...doc }), 201)
  } catch (err) {
    // El slug es único: dos colecciones no pueden llamarse igual.
    if (err.code === 11000) return error(409, 'Ya existe una colección con ese nombre.')
    throw err
  }
}

/** PATCH: cambia el nombre o la descripción (el slug queda igual). */
async function editar({ req, db }) {
  const { id, respuesta } = leerId(req)
  if (respuesta) return respuesta
  const cuerpo = await leerYValidar(req, esquemaCambiosColeccion)
  if (cuerpo.respuesta) return cuerpo.respuesta

  const doc = await db
    .collection('colecciones')
    .findOneAndUpdate({ _id: id }, { $set: cuerpo.datos }, { returnDocument: 'after' })
  if (!doc) return noEncontrado('No existe esa colección.')
  return json(coleccionPublica(doc))
}

/** PUT: reordena. Tiene que venir la lista completa, sin faltantes. */
async function reordenar({ req, db }) {
  const cuerpo = await leerYValidar(req, esquemaOrdenColecciones)
  if (cuerpo.respuesta) return cuerpo.respuesta
  const ids = cuerpo.datos.orden.map((texto) => new ObjectId(texto))

  // Se exige la lista completa: así nunca quedan dos colecciones con el mismo
  // orden ni alguna "perdida" en el medio.
  const total = await db.collection('colecciones').countDocuments()
  const encontradas = await db.collection('colecciones').countDocuments({ _id: { $in: ids } })
  if (ids.length !== total || encontradas !== total) {
    return datosInvalidos('Para reordenar, mandá todas las colecciones, cada una una vez.')
  }

  await db.collection('colecciones').bulkWrite(
    ids.map((_id, indice) => ({
      updateOne: { filter: { _id }, update: { $set: { orden: indice + 1 } } },
    })),
  )
  return json(await listaCompleta(db))
}

/** DELETE: elimina la colección; sus productos quedan sin colección. */
async function eliminar({ req, db }) {
  const { id, respuesta } = leerId(req)
  if (respuesta) return respuesta

  const { deletedCount } = await db.collection('colecciones').deleteOne({ _id: id })
  if (!deletedCount) return noEncontrado('No existe esa colección.')

  // La colección es opcional en un producto: quitarla no rompe nada y los
  // productos siguen a la venta. Se informa cuántos cambiaron.
  const { modifiedCount } = await db
    .collection('productos')
    .updateMany({ coleccionId: id }, { $set: { coleccionId: null, actualizadoEn: new Date() } })
  return json({ ok: true, productosSinColeccion: modifiedCount })
}

export default crearHandlerAdmin({
  GET: listar,
  POST: crear,
  PATCH: editar,
  PUT: reordenar,
  DELETE: eliminar,
})
