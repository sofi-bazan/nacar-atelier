/*
 * admin-stock.js  →  POST /api/admin-stock
 *
 * Botones − y + del panel: suma o resta stock a un producto.
 * Exige sesión (ver _lib/admin.js).
 *
 * Recibe (JSON): { id, cambio }  cambio = 1, -1, o la cantidad que llegó (hasta ±1000).
 * Devuelve: 200 { id, stock, disponibilidad, alerta }, 400 si los datos no
 * son válidos, 404 si el producto no existe, 409 si el stock quedaría negativo.
 *
 * El stock nunca se descuenta solo (las ventas se cierran por WhatsApp): solo
 * cambia cuando la dueña toca estos botones o lo edita en el formulario.
 */
import { ObjectId } from 'mongodb'
import { json, error, noEncontrado } from './_lib/respuestas.js'
import { crearHandlerAdmin } from './_lib/admin.js'
import { leerYValidar, esquemaStock } from './_lib/validacion.js'
import { leerConfiguracion } from './_lib/catalogo.js'
import { calcularDisponibilidad } from './_lib/precios.js'
import { calcularAlerta } from './_lib/productos.js'

/** POST: aplica el cambio de stock. */
async function ajustar({ req, db }) {
  const cuerpo = await leerYValidar(req, esquemaStock)
  if (cuerpo.respuesta) return cuerpo.respuesta
  const id = new ObjectId(cuerpo.datos.id)
  const { cambio } = cuerpo.datos

  // Cambio ATÓMICO con $inc: la base suma o resta en una sola operación.
  // Si se leyera el stock, se le sumara 1 en JavaScript y se guardara, dos
  // toques seguidos al botón (o dos pestañas abiertas) podrían pisarse y
  // perder uno de los cambios.
  // Para restar, la condición `stock >= -cambio` hace que la base solo
  // aplique el cambio si el resultado no queda negativo, también de forma
  // atómica.
  const doc = await db
    .collection('productos')
    .findOneAndUpdate(
      { _id: id, ...(cambio < 0 && { stock: { $gte: -cambio } }) },
      { $inc: { stock: cambio }, $set: { actualizadoEn: new Date() } },
      { returnDocument: 'after' },
    )

  if (!doc) {
    // No se aplicó: o el producto no existe, o el stock no alcanzaba.
    const existe = await db.collection('productos').findOne({ _id: id }, { projection: { _id: 1 } })
    if (!existe) return noEncontrado('No existe ese producto.')
    return error(409, 'El stock no puede quedar en negativo.')
  }

  const { umbralUltimasUnidades: umbral } = await leerConfiguracion(db)
  return json({
    id: String(doc._id),
    stock: doc.stock,
    disponibilidad: calcularDisponibilidad(doc.stock, doc.modoDisponibilidad, umbral),
    alerta: calcularAlerta(doc, umbral),
  })
}

export default crearHandlerAdmin({ POST: ajustar })
