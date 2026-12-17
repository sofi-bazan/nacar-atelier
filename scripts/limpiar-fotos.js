/*
 * scripts/limpiar-fotos.js  →  npm run limpiar-fotos
 *
 * Busca fotos "huérfanas" en Cloudinary: las que están en la carpeta del
 * proyecto pero ningún producto usa. Aparecen si la dueña sube una foto y
 * cierra el panel sin guardar, o si falló el borrado de una foto quitada.
 * Ocupan espacio del plan gratis de Cloudinary sin servir para nada.
 *
 * Quién lo usa: Sofía, de vez en cuando (por ejemplo, una vez por mes).
 * Recibe: MONGODB_URI, MONGODB_DB y CLOUDINARY_* del .env.
 *   (sin argumentos)  solo MUESTRA las huérfanas, no borra nada.
 *   --borrar          las borra de Cloudinary.
 * Devuelve: nada; muestra el resultado en la consola.
 *
 * Por seguridad, ignora las fotos subidas en las últimas 24 horas: podría ser
 * una subida en curso que todavía no se guardó en el producto.
 */
import { obtenerDb, cerrarConexion } from '../netlify/functions/_lib/db.js'
import { listarFotos, borrarDeCloudinary } from '../netlify/functions/_lib/cloudinary.js'

const MARGEN = 24 * 60 * 60 * 1000
const borrar = process.argv.includes('--borrar')

try {
  const db = await obtenerDb()
  // Todos los public_id que usa algún producto (publicado o borrador).
  const usadas = new Set(
    (await db.collection('productos').distinct('fotos.publicId')).filter(Boolean),
  )
  const enCloudinary = await listarFotos()
  const limite = Date.now() - MARGEN
  const huerfanas = enCloudinary.filter(
    (f) => !usadas.has(f.publicId) && f.creadaEn.getTime() < limite,
  )

  console.log(`Fotos en Cloudinary: ${enCloudinary.length}. Usadas por productos: ${usadas.size}.`)
  if (huerfanas.length === 0) {
    console.log('No hay fotos huérfanas.')
  } else {
    console.log(`Fotos huérfanas (más de 24 h sin usar): ${huerfanas.length}`)
    for (const f of huerfanas)
      console.log(`  - ${f.publicId}  (subida el ${f.creadaEn.toLocaleDateString('es-AR')})`)
    if (borrar) {
      // De a 100: es el máximo que acepta la API de Cloudinary por pedido.
      for (let i = 0; i < huerfanas.length; i += 100) {
        await borrarDeCloudinary(huerfanas.slice(i, i + 100).map((f) => f.publicId))
      }
      console.log('Listo: se borraron.')
    } else {
      console.log('Para borrarlas: npm run limpiar-fotos -- --borrar')
    }
  }
} catch (error) {
  console.error('No se pudo revisar las fotos:', error.message)
  process.exitCode = 1
} finally {
  await cerrarConexion()
}
