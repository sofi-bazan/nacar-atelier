/*
 * scripts/crear-admin.js  →  npm run crear-admin
 *
 * Crea la cuenta de la administradora del panel. Pide el usuario y la
 * contraseña por consola (la contraseña no se ve mientras se escribe).
 *
 * Quién lo usa: Sofía, una sola vez por base de datos (local y Atlas).
 * Recibe: MONGODB_URI y MONGODB_DB del .env.
 *   --reemplazar  borra la cuenta existente y crea una nueva (para cuando se
 *                 perdió el acceso y tampoco funciona la recuperación por mail).
 * Devuelve: nada; muestra el resultado en la consola.
 */
import readline from 'node:readline'
import { obtenerDb, cerrarConexion } from '../netlify/functions/_lib/db.js'
import { prepararBase } from './lib/preparar-base.js'
import { crearAdmin } from './lib/admins.js'

// Una sola interfaz de lectura para todo el script.
const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
const escribirOriginal = rl._writeToOutput.bind(rl)
let ocultar = false

// Truco habitual para no mostrar la contraseña mientras se escribe: se
// reemplaza la función interna con la que readline muestra lo que tipeás.
// Mientras `ocultar` está activo, cada tecla se muestra como un asterisco.
rl._writeToOutput = (texto) => {
  if (!ocultar) return escribirOriginal(texto)
  if (!['\r\n', '\n', '\r'].includes(texto)) process.stdout.write('*'.repeat(texto.length))
}

// Cola de líneas: cada línea que llega se guarda hasta que una pregunta la
// pida. Sin esto, si las respuestas llegan todas juntas (por ejemplo, al
// pegar texto o redirigir la entrada) mientras el script todavía se está
// conectando a la base, readline las descarta porque nadie las espera.
const lineas = []
const esperando = []
let entradaCerrada = false
rl.on('line', (linea) => (esperando.length ? esperando.shift()(linea) : lineas.push(linea)))
rl.on('close', () => {
  entradaCerrada = true
  while (esperando.length) esperando.shift()(null)
})

/** Hace una pregunta por consola y devuelve la respuesta (null si se cortó la entrada). */
function preguntar(texto, { oculta = false } = {}) {
  process.stdout.write(texto)
  // Se activa DESPUÉS de mostrar la pregunta, así la pregunta sí se ve.
  ocultar = oculta
  return new Promise((resolver) => {
    const responder = (linea) => {
      ocultar = false
      if (oculta) process.stdout.write('\n')
      resolver(linea)
    }
    if (lineas.length) responder(lineas.shift())
    else if (entradaCerrada) responder(null)
    else esperando.push(responder)
  })
}

/** Como preguntar(), pero lanza un error si se cortó la entrada. */
async function preguntarObligatorio(texto, opciones) {
  const respuesta = await preguntar(texto, opciones)
  if (respuesta === null) throw new Error('Se cortó la entrada antes de terminar.')
  return respuesta
}

const reemplazar = process.argv.includes('--reemplazar')

try {
  const db = await obtenerDb()
  console.log(`Base: "${db.databaseName}"`)
  if (reemplazar) console.log('Atención: se va a BORRAR la cuenta actual y crear una nueva.')

  const usuario = await preguntarObligatorio('Usuario (3 a 30 letras o números, sin espacios): ')
  const password = await preguntarObligatorio('Contraseña (mínimo 10 caracteres): ', {
    oculta: true,
  })
  const repetida = await preguntarObligatorio('Repetí la contraseña: ', { oculta: true })
  if (password !== repetida) throw new Error('Las contraseñas no coinciden.')

  await prepararBase(db)
  const admin = await crearAdmin(db, { usuario, password, reemplazar })
  console.log(`Listo: cuenta "${admin.usuario}" creada. Ya podés entrar en /gestion.`)
} catch (error) {
  console.error('No se pudo crear la cuenta:', error.message)
  process.exitCode = 1
} finally {
  rl.close()
  await cerrarConexion()
}
