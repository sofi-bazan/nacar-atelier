/*
 * scripts/restaurar.js  →  npm run restaurar -- respaldos/2026-12-17_14-30 --confirmar
 *
 * Vuelve a cargar un respaldo hecho con `npm run respaldar` en la base que
 * diga el .env.
 *
 * Quién lo usa: Sofía, si se perdió la base (por ejemplo, en una base nueva
 * de Atlas). Antes de restaurar, conviene correr `npm run db:indices` para
 * crear colecciones, validadores e índices.
 * Recibe:
 *   - la carpeta del respaldo (primer argumento);
 *   - --confirmar (obligatorio: es una operación importante).
 * Devuelve: nada; muestra lo que cargó.
 *
 * SEGURIDAD: nunca pisa datos. Si alguna colección ya tiene documentos, no
 * carga nada (ver importar() en scripts/lib/respaldo.js).
 */
import { readFile, readdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { obtenerDb, cerrarConexion } from '../netlify/functions/_lib/db.js'
import { importar } from './lib/respaldo.js'

const carpeta = process.argv[2]
if (!carpeta || !process.argv.includes('--confirmar')) {
  console.error(
    'Uso: npm run restaurar -- respaldos/<fecha> --confirmar\n' +
      'Restaura en la base del .env, que tiene que estar vacía.',
  )
  process.exit(1)
}

try {
  const ruta = resolve(carpeta)
  const archivos = (await readdir(ruta)).filter((a) => a.endsWith('.json'))
  const respaldo = {}
  for (const archivo of archivos) {
    respaldo[archivo.replace(/\.json$/, '')] = await readFile(resolve(ruta, archivo), 'utf8')
  }

  const db = await obtenerDb()
  console.log(`Restaurando ${ruta} en "${db.databaseName}"...`)
  const resultado = await importar(db, respaldo)
  for (const [nombre, cantidad] of Object.entries(resultado))
    console.log(`  ${nombre}: ${cantidad} documentos`)
  console.log('Listo.')
} catch (error) {
  console.error('No se pudo restaurar:', error.message)
  process.exitCode = 1
} finally {
  await cerrarConexion()
}
