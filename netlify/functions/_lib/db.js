/*
 * _lib/db.js
 *
 * Conexión a MongoDB, reutilizable entre invocaciones de las funciones.
 *
 * Quién lo usa: todas las funciones de la API, los scripts y los tests.
 * Qué recibe: lee MONGODB_URI y MONGODB_DB de las variables de entorno.
 * Qué devuelve: obtenerDb() devuelve el objeto `Db` del driver oficial.
 *
 * Por qué "reutilizable": cada función de Netlify corre en un contenedor que
 * queda "tibio" un rato después de responder. Si el cliente de Mongo se crea
 * afuera del handler (a nivel módulo), las siguientes invocaciones en ese
 * mismo contenedor reusan la conexión abierta en vez de abrir una nueva. Abrir
 * una conexión tarda cientos de milisegundos y Atlas M0 tiene un límite de
 * conexiones simultáneas, así que esto importa.
 */
import { MongoClient } from 'mongodb'

// Se guarda la PROMESA de conexión, no el cliente: si llegan dos pedidos a la
// vez antes de que termine de conectar, los dos esperan la misma conexión en
// lugar de abrir dos.
let promesaCliente = null

/** Devuelve el cliente conectado, creándolo la primera vez. */
function obtenerCliente() {
  if (!promesaCliente) {
    const uri = process.env.MONGODB_URI
    if (!uri) {
      // Error de configuración: se ve en el log de Netlify, no en el navegador.
      throw new Error('Falta la variable de entorno MONGODB_URI')
    }
    const cliente = new MongoClient(uri, {
      // Pocas conexiones por contenedor: cada función atiende un pedido a la
      // vez y puede haber varios contenedores en paralelo.
      maxPoolSize: 5,
      // Si la base no responde, fallar rápido en vez de colgar la función
      // hasta su límite de tiempo.
      serverSelectionTimeoutMS: 5000,
    })
    promesaCliente = cliente.connect().catch((error) => {
      // Si falló, se olvida la promesa para reintentar en el próximo pedido.
      promesaCliente = null
      throw error
    })
  }
  return promesaCliente
}

/** Devuelve la base de datos del proyecto (MONGODB_DB). */
export async function obtenerDb() {
  const cliente = await obtenerCliente()
  const nombre = process.env.MONGODB_DB
  if (!nombre) throw new Error('Falta la variable de entorno MONGODB_DB')
  return cliente.db(nombre)
}

/**
 * Cierra la conexión. Lo usan los scripts al terminar y los tests entre
 * archivos. Las funciones de Netlify NO lo llaman (justamente quieren
 * reusar la conexión).
 */
export async function cerrarConexion() {
  if (!promesaCliente) return
  const cliente = await promesaCliente.catch(() => null)
  promesaCliente = null
  if (cliente) await cliente.close()
}
