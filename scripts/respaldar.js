/*
 * scripts/respaldar.js  →  npm run respaldar
 *
 * Guarda una copia de la base (productos, materiales, colecciones,
 * configuración y la cuenta de administradora) en archivos, en
 * respaldos/AAAA-MM-DD_HH-MM/<coleccion>.json.
 *
 * Por qué hace falta: el plan gratis de MongoDB Atlas (M0) NO hace copias de
 * seguridad automáticas. Si se borra algo por error, se pierde. Conviene
 * correrlo de vez en cuando (por ejemplo, una vez por semana o antes de un
 * cambio grande) y guardar la carpeta en un lugar seguro (por ejemplo, un
 * Drive privado).
 *
 * Quién lo usa: Sofía, desde la consola.
 * Recibe: MONGODB_URI y MONGODB_DB del .env.
 * Devuelve: nada; muestra dónde quedó el respaldo.
 *
 * SEGURIDAD: la carpeta respaldos/ está en .gitignore: tiene datos reales
 * (incluido el hash de la contraseña) y nunca tiene que subirse a GitHub.
 * Las fotos no van: están en Cloudinary (que guarda las suyas).
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { obtenerDb, cerrarConexion } from '../netlify/functions/_lib/db.js'
import { exportar } from './lib/respaldo.js'

/** Fecha y hora para el nombre de la carpeta: 2026-12-17_14-30. */
function marcaDeTiempo() {
  const d = new Date()
  const dos = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}_${dos(d.getHours())}-${dos(d.getMinutes())}`
}

try {
  const db = await obtenerDb()
  const carpeta = new URL(`../respaldos/${marcaDeTiempo()}/`, import.meta.url)
  await mkdir(carpeta, { recursive: true })

  const respaldo = await exportar(db)
  for (const [nombre, texto] of Object.entries(respaldo)) {
    await writeFile(new URL(`${nombre}.json`, carpeta), texto, 'utf8')
    console.log(`  ${nombre}: ${JSON.parse(texto).length} documentos`)
  }
  console.log(`Listo: respaldo de "${db.databaseName}" en ${fileURLToPath(carpeta)}`)
} catch (error) {
  console.error('No se pudo hacer el respaldo:', error.message)
  process.exitCode = 1
} finally {
  await cerrarConexion()
}
