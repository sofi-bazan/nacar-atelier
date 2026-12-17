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

// --- Cuerpos JSON (pedidos POST del panel) -----------------------------------

/** Tamaño máximo del cuerpo de un pedido: 10 KB alcanzan de sobra para un formulario. */
const MAXIMO_CUERPO = 10_000

/**
 * Lee el cuerpo JSON de un pedido.
 * Devuelve { ok: true, datos } o { ok: false, mensaje }.
 *
 * SEGURIDAD:
 *   - Exige Content-Type: application/json. Un formulario HTML de otro sitio
 *     solo puede mandar text/plain o form-data, nunca JSON: es otra barrera
 *     contra CSRF.
 *   - Limita el tamaño, para que nadie mande megas de basura (denegación de
 *     servicio).
 *   - Exige un objeto: ni un array, ni un número, ni null.
 */
export async function leerCuerpoJson(req) {
  const tipo = req.headers.get('content-type') ?? ''
  if (!tipo.toLowerCase().startsWith('application/json')) {
    return { ok: false, mensaje: 'El pedido tiene que ser JSON.' }
  }
  const texto = await req.text()
  if (texto.length > MAXIMO_CUERPO) return { ok: false, mensaje: 'El pedido es demasiado grande.' }
  try {
    const datos = JSON.parse(texto)
    if (datos === null || typeof datos !== 'object' || Array.isArray(datos)) {
      return { ok: false, mensaje: 'El pedido no tiene el formato esperado.' }
    }
    return { ok: true, datos }
  } catch {
    return { ok: false, mensaje: 'El pedido no es un JSON válido.' }
  }
}

// --- Usuarios y contraseñas --------------------------------------------------

/** Usuario tal como se escribe al loguearse (se compara en minúsculas). */
const usuarioIngresado = z.string().trim().toLowerCase().min(1, 'falta el usuario').max(100)

/** Usuario nuevo: 3 a 30 caracteres, minúsculas, números, punto, guion o guion bajo. */
export const usuarioNuevo = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{3,30}$/, 'usá de 3 a 30 letras, números, punto o guion, sin espacios')

/**
 * Contraseña nueva: mínimo 10 caracteres (especificación).
 *
 * SEGURIDAD: máximo 72 BYTES. bcrypt ignora todo lo que pase de 72 bytes:
 * una contraseña más larga se guardaría "recortada" sin avisar. Se cuentan
 * bytes y no letras porque la ñ o una letra con tilde ocupan 2 bytes.
 */
export const passwordNueva = z
  .string()
  .min(10, 'tiene que tener al menos 10 caracteres')
  .refine(
    (p) => Buffer.byteLength(p, 'utf8') <= 72,
    'es demasiado larga (máximo 72 caracteres; la ñ y las letras con tilde cuentan doble)',
  )
  .refine((p) => p.trim().length > 0, 'no puede ser solo espacios')

/**
 * Login (POST /api/admin-login).
 * z.strictObject rechaza claves que no estén en la lista.
 */
export const esquemaLogin = z.strictObject({
  usuario: usuarioIngresado,
  password: z.string().min(1, 'falta la contraseña').max(200),
})

/** Cambio de contraseña (POST /api/admin-password). */
export const esquemaCambioPassword = z.strictObject({
  actual: z.string().min(1, 'falta la contraseña actual').max(200),
  nueva: passwordNueva,
})

/**
 * Recuperación de contraseña (POST /api/admin-recuperar). Dos acciones:
 *   - solicitar:   { accion: 'solicitar', usuario }
 *   - restablecer: { accion: 'restablecer', token, nueva }
 * El token son 32 bytes aleatorios en base64url: exactamente 43 caracteres.
 */
export const esquemaRecuperar = z.discriminatedUnion('accion', [
  z.strictObject({ accion: z.literal('solicitar'), usuario: usuarioIngresado }),
  z.strictObject({
    accion: z.literal('restablecer'),
    token: z.string().regex(/^[A-Za-z0-9_-]{43}$/, 'el link no es válido'),
    nueva: passwordNueva,
  }),
])
