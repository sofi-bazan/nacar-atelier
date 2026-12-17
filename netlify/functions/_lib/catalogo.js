/*
 * _lib/catalogo.js
 *
 * Convierte los documentos de la base en lo que ve la clienta, y lee los
 * datos auxiliares que hacen falta para eso (materiales, colecciones y
 * configuración).
 *
 * Quién lo usa: las funciones públicas productos.js y producto.js.
 * Qué ofrece:
 *   - leerReferencias(db): materiales y colecciones en dos Map por id.
 *   - leerConfiguracion(db): el documento de configuración, con valores por
 *     defecto si todavía no existe.
 *   - productoPublico(doc, ...): un producto para el listado.
 *   - productoDetalle(doc, ...): un producto para su ficha (con más datos).
 *
 * SEGURIDAD: datos de más en las respuestas. Las respuestas públicas se arman
 * campo por campo (una "lista blanca") en vez de devolver el documento y
 * borrarle lo privado. Así, si mañana se agrega un campo interno a la base
 * (por ejemplo, un costo de compra), NO se filtra solo a la tienda: habría que
 * agregarlo acá a propósito. Nunca salen el stock exacto, el estado, el
 * public_id de Cloudinary ni las fechas de auditoría.
 */
import {
  UMBRAL_POR_DEFECTO,
  calcularDisponibilidad,
  calcularEtiquetas,
  calcularPrecioFinal,
  porcentajeVigente,
} from './precios.js'

/** Id del único documento de la colección `configuracion`. */
export const ID_CONFIGURACION = 'tienda'

/** Configuración por defecto, mientras la dueña no cargue la suya. */
const CONFIGURACION_POR_DEFECTO = {
  whatsapp: '',
  instagram: '',
  textos: {},
  umbralUltimasUnidades: UMBRAL_POR_DEFECTO,
}

/**
 * Lee todos los materiales y colecciones y los devuelve en dos Map
 * (id en texto → documento). Son pocos (decenas), así que traerlos enteros y
 * buscarlos en memoria es más simple y rápido que un $lookup por producto.
 */
export async function leerReferencias(db) {
  const [materiales, colecciones] = await Promise.all([
    db.collection('materiales').find().toArray(),
    db.collection('colecciones').find().toArray(),
  ])
  return {
    materiales: new Map(materiales.map((m) => [String(m._id), m])),
    colecciones: new Map(colecciones.map((c) => [String(c._id), c])),
  }
}

/** Lee la configuración de la tienda, completando lo que falte con los valores por defecto. */
export async function leerConfiguracion(db) {
  const doc = await db.collection('configuracion').findOne({ _id: ID_CONFIGURACION })
  return { ...CONFIGURACION_POR_DEFECTO, ...doc }
}

/** Datos públicos de una colección. */
export function coleccionPublica(c) {
  return {
    id: String(c._id),
    nombre: c.nombre,
    slug: c.slug,
    descripcion: c.descripcion ?? '',
    orden: c.orden,
  }
}

/** Datos públicos de un material, con su ficha de cuidados completa. */
export function materialPublico(m) {
  return {
    id: String(m._id),
    nombre: m.nombre,
    durabilidad: m.durabilidad,
    color: m.color,
    resistenciaAgua: m.resistenciaAgua,
    idealPara: m.idealPara,
    cuidados: m.cuidados,
  }
}

/** Fotos ordenadas, solo con lo que necesita el navegador para mostrarlas. */
function fotosPublicas(fotos = []) {
  return [...fotos]
    .sort((a, b) => a.orden - b.orden)
    .map((f) => ({ url: f.url, ancho: f.ancho, alto: f.alto }))
}

/**
 * Producto para el listado del catálogo.
 * Recibe el documento, las referencias (de leerReferencias), el umbral de
 * "Últimas unidades" y la fecha actual.
 */
export function productoPublico(doc, referencias, umbral, ahora) {
  const material = referencias.materiales.get(String(doc.materialId))
  const coleccion = doc.coleccionId ? referencias.colecciones.get(String(doc.coleccionId)) : null
  const disponibilidad = calcularDisponibilidad(doc.stock, doc.modoDisponibilidad, umbral)
  const porcentaje = porcentajeVigente(doc.descuento, ahora)

  return {
    id: String(doc._id),
    slug: doc.slug,
    nombre: doc.nombre,
    frase: doc.frase ?? '',
    categoria: doc.categoria,
    material: material ? { id: String(material._id), nombre: material.nombre } : null,
    coleccion: coleccion
      ? { id: String(coleccion._id), nombre: coleccion.nombre, slug: coleccion.slug }
      : null,
    precio: doc.precio,
    precioFinal: calcularPrecioFinal(doc.precio, doc.descuento, ahora),
    // El descuento solo se muestra si está vigente.
    descuento: porcentaje > 0 ? { porcentaje, hasta: doc.descuento.hasta ?? null } : null,
    disponibilidad,
    etiquetas: calcularEtiquetas(
      {
        publicadoEn: doc.publicadoEn,
        descuento: doc.descuento,
        waterproof: doc.waterproof,
        disponibilidad,
      },
      ahora,
    ),
    waterproof: doc.waterproof,
    fotos: fotosPublicas(doc.fotos),
  }
}

/**
 * Producto para su ficha: lo mismo que el listado, más la descripción y la
 * ficha completa del material (durabilidad, color, cuidados, etc.).
 */
export function productoDetalle(doc, referencias, umbral, ahora) {
  const material = referencias.materiales.get(String(doc.materialId))
  return {
    ...productoPublico(doc, referencias, umbral, ahora),
    descripcion: doc.descripcion ?? '',
    material: material ? materialPublico(material) : null,
  }
}
