/*
 * scripts/cargar-datos-prueba.js  →  npm run db:datos-prueba
 *
 * Carga los datos de prueba (scripts/datos-prueba.json) en la base: 8
 * materiales, 7 colecciones, 30 productos y la configuración de la tienda.
 * Antes prepara la base (validadores e índices). Se puede correr varias
 * veces: actualiza en vez de duplicar.
 *
 * Quién lo usa: Sofía, desde la consola.
 * Recibe: MONGODB_URI y MONGODB_DB del archivo .env. Si la base NO es local,
 * exige el argumento --confirmar.
 * Devuelve: nada; muestra un resumen en la consola.
 */
import { readFile } from 'node:fs/promises'
import { obtenerDb, cerrarConexion } from '../netlify/functions/_lib/db.js'
import { prepararBase } from './lib/preparar-base.js'
import { cargarDatosPrueba } from './lib/datos-prueba.js'

/** true si la URI apunta a una base en esta misma compu. */
function esBaseLocal(uri = '') {
  return /^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(uri)
}

// SEGURIDAD: protección contra borrar datos reales. Este script pisa el
// stock, los precios y los estados de los productos que tengan el mismo
// nombre. Si se corriera por error con el .env apuntando a la base de
// producción (con productos reales cargados por la dueña), los arruinaría.
// Por eso, contra una base remota hay que pedirlo explícitamente.
if (!esBaseLocal(process.env.MONGODB_URI) && !process.argv.includes('--confirmar')) {
  console.error(
    'La base configurada en MONGODB_URI no es local.\n' +
      'Este script pisa stock, precios y estados de los productos de prueba.\n' +
      'Si estás segura de que es una base de prueba, corré:\n' +
      '  npm run db:datos-prueba -- --confirmar',
  )
  process.exit(1)
}

try {
  const datos = JSON.parse(await readFile(new URL('./datos-prueba.json', import.meta.url), 'utf8'))
  const db = await obtenerDb()
  console.log(`Cargando datos de prueba en "${db.databaseName}"...`)
  await prepararBase(db)
  const resumen = await cargarDatosPrueba(db, datos)
  console.log(
    `Listo: ${resumen.materiales} materiales, ${resumen.colecciones} colecciones ` +
      `y ${resumen.productos} productos.`,
  )
} catch (error) {
  console.error('No se pudieron cargar los datos de prueba:', error.message)
  process.exitCode = 1
} finally {
  await cerrarConexion()
}
