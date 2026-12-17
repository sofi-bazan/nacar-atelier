/*
 * scripts/lib/preparar-base.js
 *
 * Crea (o actualiza) las colecciones con sus validadores $jsonSchema y sus
 * índices. Se puede correr las veces que haga falta: si algo ya existe, lo
 * actualiza o lo deja igual ("idempotente").
 *
 * Quién lo usa: scripts/crear-indices.js, scripts/db-local.js y los tests de
 * integración.
 * Recibe: el objeto `db` del driver.
 * Devuelve: nada (lanza un error si algo falla).
 */
import {
  esquemaProductos,
  esquemaMateriales,
  esquemaColecciones,
  esquemaConfiguracion,
  esquemaAdmins,
  esquemaIntentosLogin,
} from './esquemas.js'

/** Colecciones con su validador y sus índices. */
const COLECCIONES = [
  {
    nombre: 'productos',
    esquema: esquemaProductos,
    indices: [
      // Abrir la ficha por URL y evitar dos productos con el mismo slug.
      { clave: { slug: 1 }, opciones: { name: 'slug_unico', unique: true } },
      // El catálogo filtrado por categoría (siempre filtra por estado).
      { clave: { estado: 1, categoria: 1 }, opciones: { name: 'estado_categoria' } },
      // La sección de destacados del inicio.
      { clave: { destacado: 1, ordenDestacado: 1 }, opciones: { name: 'destacados' } },
      // La búsqueda. Ignora mayúsculas y tildes. Idioma "none": sin el
      // algoritmo de raíces del español, que confunde "collar" con un verbo;
      // los plurales los resuelve netlify/functions/_lib/busqueda.js.
      // El nombre pesa más que la descripción.
      {
        clave: { nombre: 'text', descripcion: 'text' },
        opciones: {
          name: 'busqueda',
          default_language: 'none',
          weights: { nombre: 3, descripcion: 1 },
        },
      },
    ],
  },
  {
    nombre: 'materiales',
    esquema: esquemaMateriales,
    // Sin nombres repetidos ("Acero blanco" una sola vez). La collation
    // "strength: 1" hace que no distinga mayúsculas ni tildes al comparar:
    // "acero blanco" o "Acéro Blanco" cuentan como repetidos.
    indices: [
      {
        clave: { nombre: 1 },
        opciones: { name: 'nombre_unico', unique: true, collation: { locale: 'es', strength: 1 } },
      },
    ],
  },
  {
    nombre: 'colecciones',
    esquema: esquemaColecciones,
    indices: [{ clave: { slug: 1 }, opciones: { name: 'slug_unico', unique: true } }],
  },
  {
    nombre: 'configuracion',
    esquema: esquemaConfiguracion,
    indices: [],
  },
  {
    nombre: 'admins',
    esquema: esquemaAdmins,
    indices: [
      // El login busca por usuario; además, no puede haber dos iguales.
      { clave: { usuario: 1 }, opciones: { name: 'usuario_unico', unique: true } },
      // Encontrar el pedido de recuperación por el hash del token del link.
      {
        clave: { 'recuperacion.tokenHash': 1 },
        opciones: { name: 'token_recuperacion', sparse: true },
      },
    ],
  },
  {
    nombre: 'intentosLogin',
    esquema: esquemaIntentosLogin,
    indices: [
      // Índice TTL ("time to live"): MongoDB borra solo cada documento 15
      // minutos después de su creadoEn. Así la colección no crece nunca y
      // los intentos viejos dejan de contar sin que nadie los limpie.
      // (Mongo revisa los vencidos una vez por minuto, por eso el conteo
      // además filtra por fecha: ver _lib/limite-intentos.js.)
      { clave: { creadoEn: 1 }, opciones: { name: 'vencimiento', expireAfterSeconds: 15 * 60 } },
      // Contar rápido los intentos de una IP (y usuario) por tipo.
      { clave: { tipo: 1, ip: 1, usuario: 1 }, opciones: { name: 'conteo' } },
    ],
  },
]

/** Códigos de error de MongoDB cuando ya existe un índice con otras opciones. */
const INDICE_CON_OTRAS_OPCIONES = new Set([85, 86])

/**
 * Crea un índice. Si ya existe igual, no hace nada. Si existe con el mismo
 * nombre pero otras opciones (porque se cambió acá su definición), lo borra
 * y lo vuelve a crear, ya que MongoDB no deja modificar un índice.
 */
async function crearIndice(coleccion, clave, opciones) {
  try {
    await coleccion.createIndex(clave, opciones)
  } catch (error) {
    if (!INDICE_CON_OTRAS_OPCIONES.has(error.code)) throw error
    await coleccion.dropIndex(opciones.name)
    await coleccion.createIndex(clave, opciones)
  }
}

/** Crea o actualiza todas las colecciones, validadores e índices. */
export async function prepararBase(db) {
  const existentes = new Set(
    (await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name),
  )

  for (const { nombre, esquema, indices } of COLECCIONES) {
    const validador = {
      validator: { $jsonSchema: esquema },
      // strict: valida todas las inserciones y modificaciones.
      validationLevel: 'strict',
      // error: rechaza el documento (la otra opción, "warn", solo avisa en el log).
      validationAction: 'error',
    }

    if (existentes.has(nombre)) {
      // collMod actualiza el validador de una colección que ya existe.
      await db.command({ collMod: nombre, ...validador })
    } else {
      await db.createCollection(nombre, validador)
    }

    for (const { clave, opciones } of indices) {
      await crearIndice(db.collection(nombre), clave, opciones)
    }
  }
}
