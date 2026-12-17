/*
 * scripts/lib/datos-prueba.js
 *
 * Carga en la base los datos de prueba de scripts/datos-prueba.json
 * (materiales, colecciones y productos del catálogo en PDF), completando lo
 * que el JSON no trae: slug, stock, estado, fechas, destacados y un par de
 * descuentos de ejemplo.
 *
 * Quién lo usa: scripts/cargar-datos-prueba.js y los tests de integración.
 * Recibe: el `db`, los datos (el JSON ya leído) y opcionalmente `ahora`
 * (para que los tests tengan fechas fijas).
 * Devuelve: un resumen { materiales, colecciones, productos } con cuántos
 * documentos quedaron cargados.
 *
 * Es idempotente: usa "upsert" (actualizar si existe, crear si no), así que
 * correrlo dos veces no duplica nada. Busca cada material y colección por
 * nombre y cada producto por slug.
 */
import { generarSlug } from '../../netlify/functions/_lib/slug.js'
import { ID_CONFIGURACION } from '../../netlify/functions/_lib/catalogo.js'
import { fotosDemoPara } from '../../netlify/functions/_lib/fotos.js'

const MS_POR_DIA = 24 * 60 * 60 * 1000

/**
 * Stock de prueba según la posición del producto, para que en la tienda se
 * vean los tres estados. De cada 10 productos: 1 agotado, 2 con pocas
 * unidades y 7 con 5 unidades.
 */
function stockDePrueba(indice) {
  const posicion = indice % 10
  if (posicion === 3) return 0 // Agotado
  if (posicion === 6) return 2 // Últimas unidades
  if (posicion === 8) return 1 // Últimas unidades
  return 5 // Disponible
}

/**
 * Fecha de publicación de prueba: los primeros 4 productos hace pocos días
 * (llevan "Nuevo"); el resto, hace más de 30 días.
 */
function publicadoEnDePrueba(indice, ahora) {
  const dias = indice < 4 ? indice + 1 : 40 + indice
  return new Date(ahora.getTime() - dias * MS_POR_DIA)
}

/**
 * Casos especiales para probar todas las situaciones de la tienda. Se
 * identifican por el nombre del producto en el JSON.
 */
function casosEspeciales(ahora) {
  return {
    // Oferta vigente sin fecha de fin.
    'Pulsera de acero dorado con pelotitas': { descuento: { porcentaje: 15, hasta: null } },
    // Oferta vigente que vence en 10 días.
    'Cadena laminada en oro con dije de dona': {
      descuento: { porcentaje: 20, hasta: new Date(ahora.getTime() + 10 * MS_POR_DIA) },
    },
    // Oferta VENCIDA: no tiene que mostrarse.
    'Aritos de acero dorado': {
      descuento: { porcentaje: 10, hasta: new Date(ahora.getTime() - MS_POR_DIA) },
    },
    // Pieza a pedido: "Consultar disponibilidad".
    'Collar de piedras naturales': { modoDisponibilidad: 'consultar' },
    // Borrador: no tiene que aparecer en la tienda.
    'Pulsera doble de acero dorado': { estado: 'borrador' },
  }
}

/** Carga todos los datos de prueba. */
export async function cargarDatosPrueba(db, datos, { ahora = new Date() } = {}) {
  // --- Materiales: por nombre ---
  const idsMateriales = new Map()
  for (const material of datos.materiales) {
    const resultado = await db
      .collection('materiales')
      .findOneAndUpdate(
        { nombre: material.nombre },
        { $set: material },
        { upsert: true, returnDocument: 'after' },
      )
    idsMateriales.set(material.nombre, resultado)
  }

  // --- Colecciones: por nombre, con slug generado ---
  const idsColecciones = new Map()
  for (const coleccion of datos.colecciones) {
    const resultado = await db
      .collection('colecciones')
      .findOneAndUpdate(
        { nombre: coleccion.nombre },
        { $set: { ...coleccion, slug: generarSlug(coleccion.nombre) } },
        { upsert: true, returnDocument: 'after' },
      )
    idsColecciones.set(coleccion.nombre, resultado._id)
  }

  // --- Productos: por slug ---
  const especiales = casosEspeciales(ahora)
  let ordenDestacado = 1
  // Cuántos productos de cada categoría van, para alternar las fotos de muestra.
  const vistosPorCategoria = {}
  for (const [indice, p] of datos.productos.entries()) {
    const material = idsMateriales.get(p.material)
    if (!material) throw new Error(`Material desconocido en "${p.nombre}": ${p.material}`)
    const coleccionId = p.coleccion ? idsColecciones.get(p.coleccion) : null
    if (p.coleccion && !coleccionId) {
      throw new Error(`Colección desconocida en "${p.nombre}": ${p.coleccion}`)
    }

    // Número de pieza dentro de su categoría (0, 1, 2…): elige qué fotos de muestra le tocan.
    const variante = vistosPorCategoria[p.categoria] ?? 0
    vistosPorCategoria[p.categoria] = variante + 1

    const producto = {
      slug: generarSlug(p.nombre),
      nombre: p.nombre,
      frase: p.frase ?? '',
      descripcion: p.descripcion ?? '',
      categoria: p.categoria,
      materialId: material._id,
      coleccionId,
      precio: p.precio,
      descuento: null,
      stock: stockDePrueba(indice),
      modoDisponibilidad: 'automatico',
      estado: 'publicado',
      // Si el JSON no dice nada, se toma el valor por defecto del material.
      waterproof: p.waterproof ?? material.waterproofPorDefecto,
      destacado: Boolean(p.destacado),
      ordenDestacado: p.destacado ? ordenDestacado++ : null,
      // Fotos de muestra de public/img/ según la categoría (ver fotosDemoPara),
      // hasta que haya fotos reales en Cloudinary (etapa 6). Con ellas los
      // productos de prueba cumplen la regla "para publicar hace falta una foto".
      fotos: fotosDemoPara(p.categoria, variante),
      publicadoEn: publicadoEnDePrueba(indice, ahora),
      actualizadoEn: ahora,
      ...especiales[p.nombre],
    }

    await db.collection('productos').updateOne(
      { slug: producto.slug },
      {
        $set: producto,
        // creadoEn solo se escribe la primera vez (al crear el documento).
        $setOnInsert: { creadoEn: ahora },
      },
      { upsert: true },
    )
  }

  // --- Configuración de la tienda ---
  await db.collection('configuracion').updateOne(
    { _id: ID_CONFIGURACION },
    {
      $set: {
        // Número del catálogo en PDF, en formato internacional (54 9 261...).
        // A CONFIRMAR con la dueña.
        whatsapp: '5492612508683',
        instagram: 'nacar_atelier_',
        umbralUltimasUnidades: 2,
        actualizadoEn: ahora,
      },
      // Los textos no se pisan si la dueña ya los cargó.
      $setOnInsert: { textos: {} },
    },
    { upsert: true },
  )

  return {
    materiales: await db.collection('materiales').countDocuments(),
    colecciones: await db.collection('colecciones').countDocuments(),
    productos: await db.collection('productos').countDocuments(),
  }
}
