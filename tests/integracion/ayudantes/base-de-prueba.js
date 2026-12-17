/*
 * tests/integracion/ayudantes/base-de-prueba.js
 *
 * Herramientas para los tests de integración:
 *   - iniciarBase(): levanta un MongoDB en memoria, apunta la API a él
 *     (variables de entorno) y lo prepara con validadores e índices.
 *   - detenerBase(): cierra la conexión y apaga ese MongoDB.
 *   - cargarDatos(db): carga los mismos datos de prueba que usa la tienda.
 *   - pedir(handler, ruta, opciones): llama a una función de la API como lo
 *     haría Netlify y devuelve { estado, cuerpo, respuesta }.
 *   - pedirPanel(handler, ruta, opciones): lo mismo, pero como lo haría el
 *     panel: JSON, con origen, X-Requested-With, cookie e IP. Además
 *     devuelve `cookie`: la cookie de sesión que mandó el servidor (o null).
 *   - ORIGEN: el origen de la tienda en los tests.
 *   - sesionDePrueba(db): crea la cuenta de administradora y devuelve la
 *     cookie de sesión lista para usar en pedirPanel({ cookie }).
 *
 * Cada archivo de test levanta su propio MongoDB, así los archivos corren en
 * paralelo sin pisarse los datos.
 */
import { readFile } from 'node:fs/promises'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { obtenerDb, cerrarConexion } from '../../../netlify/functions/_lib/db.js'
import { prepararBase } from '../../../scripts/lib/preparar-base.js'
import { cargarDatosPrueba } from '../../../scripts/lib/datos-prueba.js'
import { crearAdmin } from '../../../scripts/lib/admins.js'
import { crearToken, NOMBRE_COOKIE } from '../../../netlify/functions/_lib/auth.js'

let servidor = null

/** Origen de la tienda en los tests (lo que valdría URL_SITIO). */
export const ORIGEN = 'http://localhost:8888'

/** Levanta MongoDB en memoria y devuelve el `db` ya preparado. */
export async function iniciarBase() {
  // launchTimeout: cuánto esperar a que MongoDB arranque. El valor por defecto
  // (10 s) a veces no alcanza cuando la compu está cargada y corren muchos
  // archivos de test en paralelo (cada uno levanta su propio MongoDB).
  servidor = await MongoMemoryServer.create({ instance: { launchTimeout: 60_000 } })
  process.env.MONGODB_URI = servidor.getUri()
  process.env.MONGODB_DB = 'nacar-test'
  process.env.JWT_SECRET = 'clave-de-prueba-solo-para-tests-'.repeat(2)
  process.env.URL_SITIO = ORIGEN
  const db = await obtenerDb()
  await prepararBase(db)
  return db
}

/** Cierra la conexión y apaga MongoDB. */
export async function detenerBase() {
  await cerrarConexion()
  if (servidor) await servidor.stop()
  servidor = null
}

/** Carga los datos de prueba de scripts/datos-prueba.json. */
export async function cargarDatos(db, opciones) {
  const archivo = new URL('../../../scripts/datos-prueba.json', import.meta.url)
  const datos = JSON.parse(await readFile(archivo, 'utf8'))
  return cargarDatosPrueba(db, datos, opciones)
}

/**
 * Llama a un handler con un Request armado a mano, igual que Netlify.
 * `ruta` es lo que va después del dominio, por ejemplo '/api/productos?q=perla'.
 */
export async function pedir(handler, ruta, opciones = {}) {
  const respuesta = await handler(new Request(`http://localhost${ruta}`, opciones))
  const cuerpo = await respuesta.json()
  return { estado: respuesta.status, cuerpo, respuesta }
}

/**
 * Llama a un handler como lo haría el panel.
 * Opciones:
 *   metodo        'POST' por defecto
 *   cuerpo        objeto que se manda como JSON (o texto, tal cual)
 *   cookie        valor "nacar_sesion=..." para mandar la sesión
 *   ip            IP de quien pide (por defecto 10.0.0.1)
 *   sinCsrf       true para NO mandar X-Requested-With
 *   origen        Origin que se manda (por defecto ORIGEN; null para no mandarlo)
 *   encabezados   encabezados extra
 *   pendientes    array donde se guardan las promesas de context.waitUntil
 */
export async function pedirPanel(handler, ruta, opciones = {}) {
  const {
    metodo = 'POST',
    cuerpo,
    cookie,
    ip = '10.0.0.1',
    sinCsrf = false,
    origen = ORIGEN,
    encabezados = {},
    pendientes = [],
  } = opciones

  const headers = new Headers({ 'Content-Type': 'application/json', ...encabezados })
  if (!sinCsrf) headers.set('X-Requested-With', 'fetch')
  if (origen) headers.set('Origin', origen)
  if (cookie) headers.set('Cookie', cookie)

  const req = new Request(`http://localhost${ruta}`, {
    method: metodo,
    headers,
    body:
      cuerpo === undefined
        ? undefined
        : typeof cuerpo === 'string'
          ? cuerpo
          : JSON.stringify(cuerpo),
  })
  // El "context" que Netlify le pasa a las funciones: IP y waitUntil.
  const context = { ip, waitUntil: (promesa) => pendientes.push(promesa) }

  const respuesta = await handler(req, context)
  const setCookie = respuesta.headers.get('set-cookie')
  return {
    estado: respuesta.status,
    cuerpo: await respuesta.json(),
    respuesta,
    setCookie,
    // Solo "nombre=valor", que es lo que el navegador manda de vuelta.
    cookie: setCookie ? setCookie.split(';')[0] : null,
  }
}

/**
 * Crea (o reemplaza) la cuenta de administradora y devuelve su cookie de
 * sesión. Firma el token directamente en vez de pasar por el login, que
 * tarda medio segundo por bcrypt (el login ya tiene sus propios tests).
 */
export async function sesionDePrueba(db) {
  const admin = await crearAdmin(db, {
    usuario: 'duena',
    password: 'contraseña-de-prueba-1',
    reemplazar: true,
  })
  return `${NOMBRE_COOKIE}=${crearToken(admin)}`
}
