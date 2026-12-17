/*
 * scripts/db-local.js  →  npm run db:local
 *
 * Levanta una base MongoDB de desarrollo en tu compu, sin instalar MongoDB ni
 * tener cuenta de Atlas. Usa mongodb-memory-server, que descarga MongoDB la
 * primera vez (unos 100 MB) y lo guarda en caché.
 *
 * Quién lo usa: Sofía, en una terminal aparte, mientras corre `npm run dev`.
 * Recibe: nada (opcional: MONGODB_DB, por defecto "nacar-atelier").
 * Devuelve: nada; deja la base corriendo hasta que apretás Ctrl+C.
 *
 * Los datos se guardan en la carpeta .datos-locales/ (ignorada por git), así
 * que no se pierden al cerrarla. Para empezar de cero, borrá esa carpeta.
 * La primera vez, si la base está vacía, carga los datos de prueba solos.
 */
import { mkdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { MongoClient } from 'mongodb'
import { prepararBase } from './lib/preparar-base.js'
import { cargarDatosPrueba } from './lib/datos-prueba.js'

// Puerto fijo (no el 27017 habitual, por si tenés otro MongoDB instalado),
// así la URI del .env no cambia nunca.
const PUERTO = 27018
const CARPETA_DATOS = new URL('../.datos-locales/', import.meta.url)
const NOMBRE_DB = process.env.MONGODB_DB || 'nacar-atelier'

await mkdir(CARPETA_DATOS, { recursive: true })

console.log('Iniciando MongoDB local (la primera vez descarga MongoDB y tarda un poco)...')
const servidor = await MongoMemoryServer.create({
  instance: {
    port: PUERTO,
    // Carpeta propia + motor wiredTiger = los datos quedan guardados en disco.
    dbPath: fileURLToPath(CARPETA_DATOS),
    storageEngine: 'wiredTiger',
  },
})

const uri = `mongodb://127.0.0.1:${PUERTO}/`
const cliente = await MongoClient.connect(uri)
const db = cliente.db(NOMBRE_DB)
await prepararBase(db)

if ((await db.collection('productos').countDocuments()) === 0) {
  const datos = JSON.parse(await readFile(new URL('./datos-prueba.json', import.meta.url), 'utf8'))
  const resumen = await cargarDatosPrueba(db, datos)
  console.log(`Base vacía: se cargaron ${resumen.productos} productos de prueba.`)
}
await cliente.close()

console.log(`
MongoDB local corriendo. En tu archivo .env poné:

  MONGODB_URI=${uri}
  MONGODB_DB=${NOMBRE_DB}

Dejá esta terminal abierta y en otra corré: npm run dev
Para detenerla: Ctrl+C
`)

/** Detiene la base SIN borrar la carpeta de datos. */
async function detener() {
  console.log('\nDeteniendo MongoDB local...')
  await servidor.stop({ doCleanup: false })
  process.exit(0)
}
process.on('SIGINT', detener)
process.on('SIGTERM', detener)
