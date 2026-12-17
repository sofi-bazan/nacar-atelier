/*
 * scripts/lib/respaldo.js
 *
 * Exportar e importar el contenido de la base, para respaldos.
 *
 * Quién lo usa: scripts/respaldar.js, scripts/restaurar.js y los tests.
 * Qué ofrece:
 *   - COLECCIONES_RESPALDADAS: las que se guardan.
 *   - exportar(db): { coleccion: [documentos] } en texto EJSON.
 *   - importar(db, respaldo): vuelve a cargar un respaldo en colecciones VACÍAS.
 *
 * EJSON ("Extended JSON") es JSON que conserva los tipos de MongoDB: un
 * ObjectId o una fecha se guardan como { "$oid": "…" } o { "$date": "…" } y
 * vuelven a ser ObjectId y Date al leerlos. Con JSON común, las fechas
 * volverían como texto y los validadores de la base las rechazarían.
 */
import { BSON } from 'mongodb'

/**
 * Colecciones que se respaldan. No van:
 *   - intentosLogin: se borran solos a los 15 minutos, no tiene sentido.
 * Sí van los admins (con el HASH de la contraseña, nunca la contraseña): sin
 * ellos, después de restaurar no se podría entrar al panel.
 */
export const COLECCIONES_RESPALDADAS = [
  'productos',
  'materiales',
  'colecciones',
  'configuracion',
  'admins',
]

/** Devuelve el contenido de la base como { coleccion: textoEJSON }. */
export async function exportar(db) {
  const respaldo = {}
  for (const nombre of COLECCIONES_RESPALDADAS) {
    const documentos = await db.collection(nombre).find().toArray()
    // relaxed: false → tipos exactos (los enteros siguen siendo int, no double).
    respaldo[nombre] = BSON.EJSON.stringify(documentos, null, 2, { relaxed: false })
  }
  return respaldo
}

/**
 * Carga un respaldo ({ coleccion: textoEJSON }) en la base.
 * Devuelve { coleccion: cantidad } con lo que cargó.
 *
 * SEGURIDAD: nunca pisa datos. Si alguna colección del respaldo ya tiene
 * documentos, no carga NADA y lanza un error: restaurar es para una base
 * vacía (por ejemplo, una nueva después de perder la anterior).
 */
export async function importar(db, respaldo) {
  const nombres = Object.keys(respaldo).filter((n) => COLECCIONES_RESPALDADAS.includes(n))
  for (const nombre of nombres) {
    const cantidad = await db.collection(nombre).countDocuments()
    if (cantidad > 0) {
      throw new Error(
        `La colección "${nombre}" no está vacía (${cantidad} documentos). No se restauró nada.`,
      )
    }
  }
  const resultado = {}
  for (const nombre of nombres) {
    const documentos = BSON.EJSON.parse(respaldo[nombre], { relaxed: false })
    if (documentos.length) await db.collection(nombre).insertMany(documentos)
    resultado[nombre] = documentos.length
  }
  return resultado
}
