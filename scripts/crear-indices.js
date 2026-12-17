/*
 * scripts/crear-indices.js  →  npm run db:indices
 *
 * Prepara la base: crea las colecciones con sus validadores $jsonSchema y
 * sus índices (o los actualiza si ya existen). Se corre una vez al crear la
 * base en Atlas, y de nuevo cada vez que cambien los esquemas o los índices.
 *
 * Quién lo usa: Sofía, desde la consola.
 * Recibe: MONGODB_URI y MONGODB_DB del archivo .env.
 * Devuelve: nada; muestra en la consola lo que hizo.
 */
import { obtenerDb, cerrarConexion } from '../netlify/functions/_lib/db.js'
import { prepararBase } from './lib/preparar-base.js'

try {
  const db = await obtenerDb()
  console.log(`Preparando la base "${db.databaseName}"...`)
  await prepararBase(db)
  console.log('Listo: colecciones, validadores e índices al día.')
} catch (error) {
  console.error('No se pudo preparar la base:', error.message)
  process.exitCode = 1
} finally {
  await cerrarConexion()
}
