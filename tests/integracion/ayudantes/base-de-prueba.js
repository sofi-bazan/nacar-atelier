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
 *
 * Cada archivo de test levanta su propio MongoDB, así los archivos corren en
 * paralelo sin pisarse los datos.
 */
import { readFile } from 'node:fs/promises'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { obtenerDb, cerrarConexion } from '../../../netlify/functions/_lib/db.js'
import { prepararBase } from '../../../scripts/lib/preparar-base.js'
import { cargarDatosPrueba } from '../../../scripts/lib/datos-prueba.js'

let servidor = null

/** Levanta MongoDB en memoria y devuelve el `db` ya preparado. */
export async function iniciarBase() {
  servidor = await MongoMemoryServer.create()
  process.env.MONGODB_URI = servidor.getUri()
  process.env.MONGODB_DB = 'nacar-test'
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
