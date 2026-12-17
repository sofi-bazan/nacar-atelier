/*
 * scripts/servidor-e2e.js
 *
 * Levanta TODO lo necesario para los tests de punta a punta (Playwright),
 * sin depender de nada de afuera:
 *   1. un MongoDB en memoria (se borra al terminar), con validadores, índices
 *      y los datos de prueba;
 *   2. la cuenta de administradora de prueba (usuario "e2e");
 *   3. `netlify dev` (tienda + API) en el puerto 8899, apuntando a esa base.
 *
 * Quién lo usa: playwright.config.js (opción webServer), en tu compu y en
 * GitHub Actions. No hace falta correrlo a mano.
 *
 * Usa puertos propios (8899 y 5199), así no choca con tu `npm run dev`
 * (8888 y 5173). Todas las variables de entorno se definen acá: no lee tu
 * .env, así los tests nunca tocan tu Atlas ni tu Cloudinary.
 */
import { spawn } from 'node:child_process'
import { readFile, mkdir } from 'node:fs/promises'
import { randomBytes } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { MongoClient } from 'mongodb'
import { prepararBase } from './lib/preparar-base.js'
import { cargarDatosPrueba } from './lib/datos-prueba.js'
import { crearAdmin } from './lib/admins.js'
import { PUERTO_E2E as PUERTO, USUARIO_E2E, PASSWORD_E2E } from './lib/e2e.js'

const PUERTO_VITE = 5199

// Carpeta FIJA para MongoDB, que se reusa en cada corrida. Sin esto, cada
// corrida dejaba una carpeta temporal nueva de unos 200 MB: en Windows,
// Playwright corta este proceso de golpe al terminar y no llega a limpiarla.
// Con la carpeta fija, siempre ocupa lo mismo.
const carpetaBase = join(tmpdir(), 'nacar-e2e-mongo')
await mkdir(carpetaBase, { recursive: true })

const base = await MongoMemoryServer.create({
  instance: { dbPath: carpetaBase, launchTimeout: 60_000 },
})
const uri = base.getUri()
const nombreDb = 'nacar-e2e'

// Base preparada, con datos de prueba y la cuenta de prueba. Primero se borra
// la base de la corrida anterior (que quedó en la carpeta fija), así cada
// corrida empieza con los mismos datos.
const cliente = await MongoClient.connect(uri)
const db = cliente.db(nombreDb)
await db.dropDatabase()
await prepararBase(db)
const datos = JSON.parse(await readFile(new URL('./datos-prueba.json', import.meta.url), 'utf8'))
await cargarDatosPrueba(db, datos)
await crearAdmin(db, { usuario: USUARIO_E2E, password: PASSWORD_E2E, reemplazar: true })
await cliente.close()

const entorno = {
  ...process.env,
  MONGODB_URI: uri,
  MONGODB_DB: nombreDb,
  // Clave al azar en cada corrida: solo sirve para estos tests.
  JWT_SECRET: randomBytes(48).toString('base64'),
  URL_SITIO: `http://localhost:${PUERTO}`,
  // Cloudinary y Resend de mentira: los tests e2e no suben fotos ni mandan mails.
  CLOUDINARY_CLOUD_NAME: 'e2e',
  CLOUDINARY_API_KEY: 'e2e',
  CLOUDINARY_API_SECRET: 'e2e',
  RESEND_API_KEY: '',
}

// netlify dev con sus propios puertos y su propio comando de Vite. Va como
// UN texto, con el comando de Vite entre comillas: con shell: true, los
// argumentos sueltos se partirían en los espacios.
// (shell: true hace falta para que "npx" funcione igual en Windows y en Linux.)
const netlify = spawn(
  `npx netlify dev --offline --port ${PUERTO} --target-port ${PUERTO_VITE} --command "npx vite --port ${PUERTO_VITE} --strictPort"`,
  { env: entorno, stdio: 'inherit', shell: true },
)

/** Apaga netlify dev y MongoDB al terminar (Playwright manda la señal). */
async function apagar() {
  netlify.kill()
  await base.stop()
  process.exit(0)
}
process.on('SIGINT', apagar)
process.on('SIGTERM', apagar)
netlify.on('exit', async (codigo) => {
  await base.stop()
  process.exit(codigo ?? 0)
})
