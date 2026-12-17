/*
 * admin-productos.js  →  /api/admin-productos
 *
 * Gestión de productos desde el panel. Exige sesión (ver _lib/admin.js).
 *
 *   GET    /api/admin-productos           todos (también borradores) + resumen de stock
 *   GET    /api/admin-productos?id=...    uno, para el formulario de edición
 *   POST   /api/admin-productos           crear (cuerpo: esquemaProductoNuevo)
 *   PATCH  /api/admin-productos?id=...    editar, publicar o pasar a borrador
 *   PUT    /api/admin-productos           elegir los destacados y su orden { destacados: [ids] }
 *   DELETE /api/admin-productos?id=...    eliminar (borra antes sus fotos de Cloudinary)
 *
 * Quién lo usa: el panel (etapa 7).
 * Devuelve: el producto con productoAdmin() (ver _lib/productos.js), o
 * { error } con 400, 404 o 409.
 */
import { ObjectId } from 'mongodb'
import { json, error, datosInvalidos, noEncontrado } from './_lib/respuestas.js'
import { crearHandlerAdmin, leerId } from './_lib/admin.js'
import {
  leerYValidar,
  esquemaProductoNuevo,
  esquemaCambiosProducto,
  esquemaDestacados,
} from './_lib/validacion.js'
import { leerConfiguracion } from './_lib/catalogo.js'
import { productoAdmin, generarSlugUnico, siguienteOrdenDestacado } from './_lib/productos.js'
import { borrarFotosDeCloudinary } from './_lib/fotos.js'

const SIN_FOTOS_PARA_PUBLICAR =
  'Para publicar, el producto tiene que tener al menos una foto. Guardalo como borrador y sumale fotos.'

/** Lee el umbral de "Últimas unidades" (para calcular disponibilidad y alertas). */
async function leerUmbral(db) {
  return (await leerConfiguracion(db)).umbralUltimasUnidades
}

/**
 * Verifica que el material y la colección elegidos existan.
 * Devuelve un Response 400 si alguno no existe, o null si están bien.
 */
async function verificarReferencias(db, { materialId, coleccionId }) {
  if (
    materialId &&
    !(await db.collection('materiales').findOne({ _id: new ObjectId(materialId) }))
  ) {
    return datosInvalidos('El material elegido no existe.')
  }
  if (
    coleccionId &&
    !(await db.collection('colecciones').findOne({ _id: new ObjectId(coleccionId) }))
  ) {
    return datosInvalidos('La colección elegida no existe.')
  }
  return null
}

/** GET: lista completa (o uno, con ?id=). */
async function listar({ req, db }) {
  const umbral = await leerUmbral(db)
  const ahora = new Date()

  if (new URL(req.url).searchParams.has('id')) {
    const { id, respuesta } = leerId(req)
    if (respuesta) return respuesta
    const doc = await db.collection('productos').findOne({ _id: id })
    if (!doc) return noEncontrado('No existe ese producto.')
    return json(productoAdmin(doc, umbral, ahora))
  }

  const documentos = await db.collection('productos').find().sort({ creadoEn: -1 }).toArray()
  const productos = documentos.map((doc) => productoAdmin(doc, umbral, ahora))
  // Para el aviso de arriba del panel ("productos con stock bajo o agotados").
  const resumen = {
    agotados: productos.filter((p) => p.alerta === 'agotado').length,
    stockBajo: productos.filter((p) => p.alerta === 'stock-bajo').length,
  }
  return json({ productos, resumen })
}

/** POST: crea un producto. */
async function crear({ req, db }) {
  const cuerpo = await leerYValidar(req, esquemaProductoNuevo)
  if (cuerpo.respuesta) return cuerpo.respuesta
  const datos = cuerpo.datos

  const rechazo = await verificarReferencias(db, datos)
  if (rechazo) return rechazo
  // Un producto nuevo todavía no tiene fotos (se suman después): no se puede
  // crear publicado.
  if (datos.estado === 'publicado') return datosInvalidos(SIN_FOTOS_PARA_PUBLICAR)

  const slug = await generarSlugUnico(db, datos.nombre)
  if (!slug) return datosInvalidos('El nombre tiene que tener letras o números.')

  const material = await db
    .collection('materiales')
    .findOne({ _id: new ObjectId(datos.materialId) })
  const ahora = new Date()
  const destacado = datos.destacado ?? false
  const doc = {
    slug,
    nombre: datos.nombre,
    frase: datos.frase ?? '',
    descripcion: datos.descripcion ?? '',
    categoria: datos.categoria,
    materialId: material._id,
    coleccionId: datos.coleccionId ? new ObjectId(datos.coleccionId) : null,
    precio: datos.precio,
    descuento: null,
    stock: datos.stock ?? 0,
    modoDisponibilidad: datos.modoDisponibilidad ?? 'automatico',
    estado: 'borrador',
    // Si no se indica, se toma el valor por defecto del material (la
    // especificación: "el panel marca Waterproof al elegir ese material").
    waterproof: datos.waterproof ?? material.waterproofPorDefecto,
    destacado,
    ordenDestacado: destacado ? await siguienteOrdenDestacado(db) : null,
    fotos: [],
    publicadoEn: null,
    creadoEn: ahora,
    actualizadoEn: ahora,
  }

  try {
    const { insertedId } = await db.collection('productos').insertOne(doc)
    return json(productoAdmin({ _id: insertedId, ...doc }, await leerUmbral(db), ahora), 201)
  } catch (err) {
    // Dos altas simultáneas con el mismo nombre: el índice único lo frena.
    if (err.code === 11000) return error(409, 'Ya existe un producto con ese nombre.')
    throw err
  }
}

/** PATCH: edita campos, publica o pasa a borrador. */
async function editar({ req, db }) {
  const { id, respuesta } = leerId(req)
  if (respuesta) return respuesta
  const cuerpo = await leerYValidar(req, esquemaCambiosProducto)
  if (cuerpo.respuesta) return cuerpo.respuesta
  const cambios = cuerpo.datos

  const actual = await db.collection('productos').findOne({ _id: id })
  if (!actual) return noEncontrado('No existe ese producto.')
  const rechazo = await verificarReferencias(db, cambios)
  if (rechazo) return rechazo

  const ahora = new Date()
  // SEGURIDAD: solo se escriben campos que pasaron por el esquema (lista
  // blanca de Zod con strictObject); nada del cuerpo llega "tal cual".
  const $set = { ...cambios, actualizadoEn: ahora }
  if (cambios.materialId) $set.materialId = new ObjectId(cambios.materialId)
  if ('coleccionId' in cambios) {
    $set.coleccionId = cambios.coleccionId ? new ObjectId(cambios.coleccionId) : null
  }

  // El slug sigue al nombre mientras el producto nunca se publicó. Una vez
  // publicado, queda fijo: su URL ya pudo haberse compartido en Instagram.
  if (cambios.nombre && !actual.publicadoEn) {
    const slug = await generarSlugUnico(db, cambios.nombre, actual._id)
    if (!slug) return datosInvalidos('El nombre tiene que tener letras o números.')
    $set.slug = slug
  }

  if (cambios.estado === 'publicado') {
    if ((actual.fotos ?? []).length === 0) return datosInvalidos(SIN_FOTOS_PARA_PUBLICAR)
    // La fecha de la PRIMERA publicación (para la etiqueta "Nuevo"). Si vuelve
    // de borrador, conserva la original: es una reposición, no una novedad.
    if (!actual.publicadoEn) $set.publicadoEn = ahora
  }

  if (cambios.destacado === true && actual.ordenDestacado == null) {
    $set.ordenDestacado = await siguienteOrdenDestacado(db)
  }
  if (cambios.destacado === false) $set.ordenDestacado = null

  try {
    const doc = await db
      .collection('productos')
      .findOneAndUpdate({ _id: id }, { $set }, { returnDocument: 'after' })
    return json(productoAdmin(doc, await leerUmbral(db), ahora))
  } catch (err) {
    if (err.code === 11000) return error(409, 'Ya existe un producto con ese nombre.')
    throw err
  }
}

/** PUT: define cuáles son los destacados y en qué orden. */
async function ordenarDestacados({ req, db }) {
  const cuerpo = await leerYValidar(req, esquemaDestacados)
  if (cuerpo.respuesta) return cuerpo.respuesta
  const ids = cuerpo.datos.destacados.map((texto) => new ObjectId(texto))

  const existentes = await db.collection('productos').countDocuments({ _id: { $in: ids } })
  if (existentes !== ids.length) return datosInvalidos('Alguno de los productos no existe.')

  const ahora = new Date()
  await db.collection('productos').bulkWrite([
    // Los que no están en la lista dejan de ser destacados...
    {
      updateMany: {
        filter: { _id: { $nin: ids }, destacado: true },
        update: { $set: { destacado: false, ordenDestacado: null, actualizadoEn: ahora } },
      },
    },
    // ...y los de la lista quedan destacados, en ese orden (1, 2, 3...).
    ...ids.map((_id, indice) => ({
      updateOne: {
        filter: { _id },
        update: { $set: { destacado: true, ordenDestacado: indice + 1, actualizadoEn: ahora } },
      },
    })),
  ])

  const umbral = await leerUmbral(db)
  const destacados = await db
    .collection('productos')
    .find({ destacado: true })
    .sort({ ordenDestacado: 1 })
    .toArray()
  return json(destacados.map((doc) => productoAdmin(doc, umbral, ahora)))
}

/** DELETE: elimina el producto y sus fotos. */
async function eliminar({ req, db }) {
  const { id, respuesta } = leerId(req)
  if (respuesta) return respuesta
  const doc = await db.collection('productos').findOne({ _id: id })
  if (!doc) return noEncontrado('No existe ese producto.')

  // Primero las fotos de Cloudinary, DESPUÉS el producto (especificación).
  // Si Cloudinary falla, el producto queda como estaba: así no quedan fotos
  // huérfanas ocupando espacio que ya nadie podría borrar desde el panel.
  try {
    await borrarFotosDeCloudinary((doc.fotos ?? []).map((f) => f.publicId))
  } catch (err) {
    console.error('[admin-productos] No se pudieron borrar las fotos:', err)
    return error(
      500,
      'No se pudieron borrar las fotos del producto, así que no se eliminó. Probá de nuevo en un rato.',
    )
  }

  await db.collection('productos').deleteOne({ _id: id })
  return json({ ok: true })
}

export default crearHandlerAdmin({
  GET: listar,
  POST: crear,
  PATCH: editar,
  PUT: ordenarDestacados,
  DELETE: eliminar,
})
