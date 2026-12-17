/*
 * _lib/validacion.js
 *
 * Validación de todo lo que llega del navegador antes de usarlo en una
 * consulta a MongoDB.
 *
 * Quién lo usa: todas las funciones de la API, al principio del handler.
 * Qué ofrece:
 *   - CATEGORIAS: la lista fija de categorías.
 *   - esObjectIdValido(texto): si es un id de Mongo bien formado.
 *   - contieneOperadores(valor): si un objeto trae claves peligrosas ($, .).
 *   - validar(esquema, datos): corre un esquema de Zod y devuelve un
 *     resultado simple { ok, datos } o { ok: false, mensaje }.
 *   - esquemaFiltrosCatalogo / esquemaSlug: esquemas de los endpoints públicos.
 *
 * SEGURIDAD: inyección NoSQL. Si un endpoint recibiera { "$ne": null } en
 * lugar de un texto y lo pasara directo a una consulta, Mongo lo leería como
 * un operador ("distinto de null", o sea, cualquier cosa). Por eso nada de lo
 * que manda el navegador llega a una consulta sin validar antes su TIPO: un
 * esquema de Zod que pide un string rechaza un objeto.
 */
import { z } from 'zod'

// Mensajes de error de Zod en español ("Opción inválida…" en vez de
// "Invalid option…"). Es una configuración global: vale para todos los esquemas.
z.config(z.locales.es())

/** Categorías fijas de producto (un enum, no una colección de la base). */
export const CATEGORIAS = ['anillos', 'pulseras', 'collares', 'aros']

/** Órdenes posibles del catálogo. */
export const ORDENES = ['recientes', 'precio-asc', 'precio-desc']

/**
 * Indica si un texto es un ObjectId de Mongo válido: exactamente 24
 * caracteres hexadecimales.
 *
 * SEGURIDAD: no se usa ObjectId.isValid() solo, porque también acepta
 * cualquier texto de 12 caracteres (por ejemplo "aaaaaaaaaaaa"), que el
 * driver interpreta como 12 bytes. No es peligroso, pero sí sorprendente: un
 * id "inventado" pasaría la validación. Con la expresión regular, solo pasa
 * el formato que realmente usamos.
 */
export function esObjectIdValido(texto) {
  return typeof texto === 'string' && /^[a-f\d]{24}$/i.test(texto)
}

/**
 * Recorre un valor (objeto, array o primitivo) y devuelve true si alguna
 * clave empieza con "$" o tiene un punto.
 *
 * SEGURIDAD: inyección NoSQL. Las claves con "$" son operadores de Mongo
 * ($ne, $gt, $where...) y las claves con "." apuntan a campos internos
 * ("fotos.0.url"). Ninguna clave legítima de este proyecto las usa, así que
 * cualquier dato que las traiga se rechaza entero. Es una segunda barrera,
 * además de los esquemas de Zod.
 */
export function contieneOperadores(valor) {
  if (Array.isArray(valor)) return valor.some(contieneOperadores)
  if (valor !== null && typeof valor === 'object') {
    return Object.entries(valor).some(
      ([clave, interno]) =>
        clave.startsWith('$') || clave.includes('.') || contieneOperadores(interno),
    )
  }
  return false
}

/**
 * Valida `datos` con un esquema de Zod.
 * Devuelve { ok: true, datos } con los datos ya limpios (por ejemplo, con
 * espacios recortados), o { ok: false, mensaje } con el primer problema.
 */
export function validar(esquema, datos) {
  if (contieneOperadores(datos)) {
    return { ok: false, mensaje: 'Los datos enviados no son válidos.' }
  }
  const resultado = esquema.safeParse(datos)
  if (!resultado.success) {
    const problema = resultado.error.issues[0]
    const campo = problema.path.join('.')
    return { ok: false, mensaje: campo ? `${campo}: ${problema.message}` : problema.message }
  }
  return { ok: true, datos: resultado.data }
}

/**
 * Convierte los parámetros de la URL (?categoria=collares&q=perla) en un
 * objeto común, quedándose solo con las claves conocidas. Las demás se
 * ignoran (por ejemplo, ?utm_source=instagram no rompe nada).
 * Si una clave viene repetida, se toma la primera.
 */
export function leerParametros(url, clavesConocidas) {
  const parametros = new URL(url).searchParams
  const resultado = {}
  for (const clave of clavesConocidas) {
    const valor = parametros.get(clave)
    // Un parámetro vacío (?q=) es lo mismo que no mandarlo.
    if (valor !== null && valor.trim() !== '') resultado[clave] = valor
  }
  return resultado
}

/** Formato de un slug: minúsculas, números y guiones simples. */
const slug = z
  .string()
  .trim()
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'formato inválido')

/** Filtros del catálogo público (GET /api/productos). */
export const esquemaFiltrosCatalogo = z.object({
  categoria: z.enum(CATEGORIAS).optional(),
  material: z.string().refine(esObjectIdValido, 'id inválido').optional(),
  coleccion: slug.optional(),
  // SEGURIDAD: largo máximo en la búsqueda, para que nadie mande textos
  // enormes que hagan trabajar de más a la base (denegación de servicio).
  q: z.string().trim().min(2, 'buscá al menos 2 letras').max(60).optional(),
  orden: z.enum(ORDENES).optional(),
  destacados: z.literal('1').optional(),
})

/** Slug de un producto (GET /api/producto?slug=...). */
export const esquemaSlug = z.object({ slug })
