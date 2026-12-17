/*
 * admin-materiales.js  →  /api/admin-materiales
 *
 * Gestión de materiales y su ficha de cuidados (la de "Cuidá tu joya").
 * Exige sesión (ver _lib/admin.js).
 *
 *   GET    /api/admin-materiales          todos, con cuántos productos los usan
 *   POST   /api/admin-materiales          crear (nombre obligatorio; el resto de la ficha, opcional)
 *   PATCH  /api/admin-materiales?id=...   editar cualquier campo
 *   DELETE /api/admin-materiales?id=...   eliminar (solo si ningún producto lo usa)
 *
 * Devuelve: el material (o la lista), o { error } con 400, 404 o 409.
 */
import { json, error, noEncontrado } from './_lib/respuestas.js'
import { crearHandlerAdmin, leerId } from './_lib/admin.js'
import { leerYValidar, esquemaMaterialNuevo, esquemaCambiosMaterial } from './_lib/validacion.js'
import { materialPublico } from './_lib/catalogo.js'

/** Material con el dato que solo usa el panel (waterproofPorDefecto). */
function materialAdmin(m) {
  return { ...materialPublico(m), waterproofPorDefecto: m.waterproofPorDefecto }
}

/** Traduce el error de nombre repetido (índice único) a un 409. */
function siNombreRepetido(err) {
  if (err.code === 11000) return error(409, 'Ya existe un material con ese nombre.')
  throw err
}

/** GET: todos, en orden alfabético, con la cantidad de productos que los usan. */
async function listar({ db }) {
  const [materiales, grupos] = await Promise.all([
    db.collection('materiales').find().sort({ nombre: 1 }).collation({ locale: 'es' }).toArray(),
    db
      .collection('productos')
      .aggregate([{ $group: { _id: '$materialId', cantidad: { $sum: 1 } } }])
      .toArray(),
  ])
  const cantidades = new Map(grupos.map((g) => [String(g._id), g.cantidad]))
  return json(
    materiales.map((m) => ({
      ...materialAdmin(m),
      cantidadProductos: cantidades.get(String(m._id)) ?? 0,
    })),
  )
}

/** POST: crea un material. */
async function crear({ req, db }) {
  const cuerpo = await leerYValidar(req, esquemaMaterialNuevo)
  if (cuerpo.respuesta) return cuerpo.respuesta
  const doc = {
    durabilidad: '',
    color: '',
    resistenciaAgua: '',
    idealPara: '',
    cuidados: '',
    waterproofPorDefecto: false,
    ...cuerpo.datos,
  }
  try {
    const { insertedId } = await db.collection('materiales').insertOne(doc)
    return json(materialAdmin({ _id: insertedId, ...doc }), 201)
  } catch (err) {
    return siNombreRepetido(err)
  }
}

/** PATCH: edita el material (y su ficha). */
async function editar({ req, db }) {
  const { id, respuesta } = leerId(req)
  if (respuesta) return respuesta
  const cuerpo = await leerYValidar(req, esquemaCambiosMaterial)
  if (cuerpo.respuesta) return cuerpo.respuesta
  try {
    const doc = await db
      .collection('materiales')
      .findOneAndUpdate({ _id: id }, { $set: cuerpo.datos }, { returnDocument: 'after' })
    if (!doc) return noEncontrado('No existe ese material.')
    return json(materialAdmin(doc))
  } catch (err) {
    return siNombreRepetido(err)
  }
}

/** DELETE: elimina el material, si ningún producto lo usa. */
async function eliminar({ req, db }) {
  const { id, respuesta } = leerId(req)
  if (respuesta) return respuesta
  if (!(await db.collection('materiales').findOne({ _id: id }))) {
    return noEncontrado('No existe ese material.')
  }

  // Todo producto TIENE que tener un material (es obligatorio): no se puede
  // borrar uno en uso sin dejar productos rotos. La dueña primero tiene que
  // cambiarles el material o eliminarlos.
  const enUso = await db.collection('productos').countDocuments({ materialId: id })
  if (enUso > 0) {
    return error(
      409,
      `No se puede eliminar: lo usan ${enUso} producto${enUso === 1 ? '' : 's'}. Cambiales el material primero.`,
    )
  }

  await db.collection('materiales').deleteOne({ _id: id })
  return json({ ok: true })
}

export default crearHandlerAdmin({ GET: listar, POST: crear, PATCH: editar, DELETE: eliminar })
