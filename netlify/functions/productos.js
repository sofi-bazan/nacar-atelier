/*
 * productos.js  →  GET /api/productos
 *
 * Catálogo público: la lista de productos publicados, con filtros, búsqueda
 * y orden.
 *
 * Quién lo usa: el inicio (destacados) y el catálogo de la tienda.
 * Recibe (todos opcionales, en la URL):
 *   categoria   anillos | pulseras | collares | aros
 *   material    id del material
 *   coleccion   slug de la colección (por ejemplo "naturaleza")
 *   q           texto a buscar en el nombre y la descripción (2 a 60 letras)
 *   orden       recientes (por defecto) | precio-asc | precio-desc
 *   destacados  "1" para traer solo los destacados, en el orden que eligió la dueña
 * Devuelve: 200 con un array de productos (ver _lib/catalogo.js), 400 si un
 * filtro no es válido, 405 si no es GET.
 *
 * No hay paginación a propósito: el catálogo tiene entre 60 y 70 productos,
 * así que se devuelven todos y el navegador no tiene que hacer más pedidos.
 * Si algún día pasa de unos 300, conviene agregarla.
 */
import { ObjectId } from 'mongodb'
import { obtenerDb } from './_lib/db.js'
import { json, datosInvalidos, metodoNoPermitido, errorInterno } from './_lib/respuestas.js'
import { validar, leerParametros, esquemaFiltrosCatalogo } from './_lib/validacion.js'
import { leerReferencias, leerConfiguracion, productoPublico } from './_lib/catalogo.js'
import { armarBusqueda } from './_lib/busqueda.js'

const PARAMETROS = ['categoria', 'material', 'coleccion', 'q', 'orden', 'destacados']

/** Funciones de orden: reciben dos { doc, publico } y los comparan. */
const ORDENAR = {
  // Más nuevos primero (por fecha de publicación).
  recientes: (a, b) => fecha(b.doc.publicadoEn) - fecha(a.doc.publicadoEn),
  // Por precio FINAL (con descuento), que es el que ve la clienta.
  'precio-asc': (a, b) => a.publico.precioFinal - b.publico.precioFinal,
  'precio-desc': (a, b) => b.publico.precioFinal - a.publico.precioFinal,
  // Destacados: en el orden elegido por la dueña; sin orden, al final.
  destacados: (a, b) => (a.doc.ordenDestacado ?? Infinity) - (b.doc.ordenDestacado ?? Infinity),
  // Búsqueda: los más parecidos a lo buscado primero.
  relevancia: (a, b) => b.doc.puntaje - a.doc.puntaje,
}

/** 1 si el producto está agotado y 0 si no (para ordenar los agotados al final). */
function agotado(item) {
  return item.publico.disponibilidad === 'agotado' ? 1 : 0
}

/** Convierte una fecha (o nada) en milisegundos, para poder comparar. */
function fecha(valor) {
  return valor ? new Date(valor).getTime() : 0
}

export default async function handler(req) {
  if (req.method !== 'GET') return metodoNoPermitido(['GET'])

  // SEGURIDAD: inyección NoSQL. Los filtros se validan (tipo, valores
  // permitidos y largo) antes de tocar la base. Por ejemplo, `categoria`
  // solo puede ser una de las cuatro categorías.
  const validacion = validar(esquemaFiltrosCatalogo, leerParametros(req.url, PARAMETROS))
  if (!validacion.ok) return datosInvalidos(validacion.mensaje)
  const filtros = validacion.datos

  try {
    const db = await obtenerDb()
    const [referencias, configuracion] = await Promise.all([
      leerReferencias(db),
      leerConfiguracion(db),
    ])

    // SEGURIDAD: la tienda nunca ve borradores, aunque alguien arme la URL a mano.
    const consulta = { estado: 'publicado' }
    if (filtros.categoria) consulta.categoria = filtros.categoria
    if (filtros.material) consulta.materialId = new ObjectId(filtros.material)
    if (filtros.destacados) consulta.destacado = true
    if (filtros.coleccion) {
      const coleccion = [...referencias.colecciones.values()].find(
        (c) => c.slug === filtros.coleccion,
      )
      // Una colección que no existe no es un error: simplemente no hay productos.
      if (!coleccion) return json([])
      consulta.coleccionId = coleccion._id
    }

    const opciones = {}
    if (filtros.q) {
      // Búsqueda con el índice de texto en nombre y descripción. No importan
      // mayúsculas ni tildes, y armarBusqueda suma singulares y plurales
      // ("collares" encuentra "collar"). Ver _lib/busqueda.js.
      const busqueda = armarBusqueda(filtros.q)
      // Si solo escribió palabras vacías ("de la"), no hay nada que buscar.
      if (!busqueda) return json([])
      consulta.$text = { $search: busqueda }
      // Pide a Mongo el puntaje de parecido, para ordenar por relevancia.
      opciones.projection = { puntaje: { $meta: 'textScore' } }
    }

    const documentos = await db.collection('productos').find(consulta, opciones).toArray()

    const ahora = new Date()
    const umbral = configuracion.umbralUltimasUnidades
    const items = documentos.map((doc) => ({
      doc,
      publico: productoPublico(doc, referencias, umbral, ahora),
    }))

    // Qué orden usar: el pedido; si no hay, destacados > relevancia > recientes.
    const criterio =
      filtros.orden ?? (filtros.destacados ? 'destacados' : filtros.q ? 'relevancia' : 'recientes')
    // Los agotados van siempre al final, sea cual sea el orden (decisión de
    // la dueña): primero se compara si está agotado y, si los dos lo están
    // o ninguno, se usa el criterio elegido.
    items.sort((a, b) => agotado(a) - agotado(b) || ORDENAR[criterio](a, b))

    return json(items.map((item) => item.publico))
  } catch (err) {
    return errorInterno(err, 'GET /api/productos')
  }
}
