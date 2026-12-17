/*
 * scripts/lib/esquemas.js
 *
 * Validadores $jsonSchema de cada colección de MongoDB.
 *
 * Quién lo usa: preparar-base.js, que los aplica al crear o actualizar las
 * colecciones (scripts crear-indices, db-local y los tests).
 *
 * MongoDB no obliga a tener un esquema, pero se le puede pedir que valide
 * cada documento que se inserta o modifica. Si un documento no cumple, la
 * base lo RECHAZA con un error.
 *
 * SEGURIDAD: segunda barrera de validación. La API ya valida todo con Zod,
 * pero si algún día alguien escribe en la base salteándose la API (un script
 * con un error, una edición a mano en Atlas, un bug), la base igual rechaza
 * datos mal formados: un precio en texto, una categoría inventada, un campo
 * de más. `additionalProperties: false` impide guardar campos que no estén
 * en esta lista.
 *
 * Sobre los tipos: 'int' es un entero de 32 bits. El driver de Node guarda
 * como 'int' los números enteros de JavaScript que entran en 32 bits (hasta
 * 2.147.483.647), así que un precio como 45000 llega como 'int'.
 */

/** Atajo: un campo que puede ser de un tipo o null. */
const oNulo = (tipo) => ({ bsonType: [tipo, 'null'] })

/** Texto con largo mínimo y máximo. */
const texto = (min, max) => ({ bsonType: 'string', minLength: min, maxLength: max })

export const esquemaProductos = {
  bsonType: 'object',
  additionalProperties: false,
  required: [
    '_id',
    'slug',
    'nombre',
    'categoria',
    'materialId',
    'precio',
    'stock',
    'modoDisponibilidad',
    'estado',
    'waterproof',
    'destacado',
    'fotos',
    'creadoEn',
    'actualizadoEn',
  ],
  properties: {
    _id: { bsonType: 'objectId' },
    slug: { bsonType: 'string', pattern: '^[a-z0-9]+(-[a-z0-9]+)*$', maxLength: 100 },
    nombre: texto(3, 80),
    frase: texto(0, 120),
    descripcion: texto(0, 600),
    categoria: { enum: ['anillos', 'pulseras', 'collares', 'aros'] },
    materialId: { bsonType: 'objectId' },
    coleccionId: oNulo('objectId'),
    precio: { bsonType: 'int', minimum: 1 },
    descuento: {
      bsonType: ['object', 'null'],
      additionalProperties: false,
      required: ['porcentaje'],
      properties: {
        porcentaje: { bsonType: 'int', minimum: 1, maximum: 90 },
        hasta: oNulo('date'),
      },
    },
    stock: { bsonType: 'int', minimum: 0 },
    modoDisponibilidad: { enum: ['automatico', 'consultar'] },
    estado: { enum: ['publicado', 'borrador'] },
    waterproof: { bsonType: 'bool' },
    destacado: { bsonType: 'bool' },
    ordenDestacado: oNulo('int'),
    fotos: {
      bsonType: 'array',
      maxItems: 5,
      items: {
        bsonType: 'object',
        additionalProperties: false,
        required: ['publicId', 'url', 'ancho', 'alto', 'orden'],
        properties: {
          publicId: { bsonType: 'string' },
          url: { bsonType: 'string', pattern: '^(https://|/)' },
          ancho: { bsonType: 'int', minimum: 1 },
          alto: { bsonType: 'int', minimum: 1 },
          orden: { bsonType: 'int', minimum: 0 },
        },
      },
    },
    publicadoEn: oNulo('date'),
    creadoEn: { bsonType: 'date' },
    actualizadoEn: { bsonType: 'date' },
  },
}

export const esquemaMateriales = {
  bsonType: 'object',
  additionalProperties: false,
  required: [
    '_id',
    'nombre',
    'durabilidad',
    'color',
    'resistenciaAgua',
    'idealPara',
    'cuidados',
    'waterproofPorDefecto',
  ],
  properties: {
    _id: { bsonType: 'objectId' },
    nombre: texto(2, 60),
    durabilidad: texto(0, 300),
    color: texto(0, 300),
    resistenciaAgua: texto(0, 300),
    idealPara: texto(0, 300),
    cuidados: texto(0, 600),
    waterproofPorDefecto: { bsonType: 'bool' },
  },
}

export const esquemaColecciones = {
  bsonType: 'object',
  additionalProperties: false,
  required: ['_id', 'nombre', 'slug', 'orden'],
  properties: {
    _id: { bsonType: 'objectId' },
    nombre: texto(2, 60),
    slug: { bsonType: 'string', pattern: '^[a-z0-9]+(-[a-z0-9]+)*$', maxLength: 100 },
    descripcion: texto(0, 300),
    orden: { bsonType: 'int', minimum: 0 },
  },
}

export const esquemaConfiguracion = {
  bsonType: 'object',
  additionalProperties: false,
  required: ['_id', 'whatsapp', 'instagram', 'textos', 'umbralUltimasUnidades'],
  properties: {
    // Un solo documento, con id fijo "tienda".
    _id: { enum: ['tienda'] },
    // Número en formato internacional, solo dígitos (54 9 261 ...), como lo
    // pide el link de WhatsApp. Vacío mientras no se cargue.
    whatsapp: { bsonType: 'string', pattern: '^([0-9]{10,15})?$' },
    instagram: { bsonType: 'string', pattern: '^[A-Za-z0-9._]{0,30}$' },
    // Los textos de la tienda se definen en la etapa de la tienda y el panel.
    textos: { bsonType: 'object' },
    umbralUltimasUnidades: { bsonType: 'int', minimum: 0, maximum: 10 },
    actualizadoEn: { bsonType: 'date' },
  },
}

export const esquemaAdmins = {
  bsonType: 'object',
  additionalProperties: false,
  required: ['_id', 'usuario', 'hashPassword', 'versionSesion', 'creadoEn', 'actualizadoEn'],
  properties: {
    _id: { bsonType: 'objectId' },
    // Minúsculas, números, punto, guion y guion bajo (se guarda en minúsculas).
    usuario: { bsonType: 'string', pattern: '^[a-z0-9._-]{3,30}$' },
    // SEGURIDAD: solo se guarda el hash de bcrypt, nunca la contraseña. El
    // patrón exige el formato de bcrypt ($2a$ o $2b$, costo, 53 caracteres),
    // así la base rechaza una contraseña guardada en texto plano por error.
    hashPassword: { bsonType: 'string', pattern: '^\\$2[ab]\\$\\d{2}\\$.{53}$' },
    // Se incrementa al cambiar o recuperar la contraseña: invalida las
    // sesiones abiertas (ver netlify/functions/_lib/auth.js).
    versionSesion: { bsonType: 'int', minimum: 0 },
    // Pedido de recuperación pendiente, o null. Se guarda el HASH del token.
    recuperacion: {
      bsonType: ['object', 'null'],
      additionalProperties: false,
      required: ['tokenHash', 'vence'],
      properties: {
        tokenHash: { bsonType: 'string', pattern: '^[a-f0-9]{64}$' },
        vence: { bsonType: 'date' },
      },
    },
    creadoEn: { bsonType: 'date' },
    actualizadoEn: { bsonType: 'date' },
  },
}

export const esquemaIntentosLogin = {
  bsonType: 'object',
  additionalProperties: false,
  required: ['_id', 'tipo', 'ip', 'creadoEn'],
  properties: {
    _id: { bsonType: 'objectId' },
    // 'login': contraseña incorrecta. 'recuperacion': pedido de mail.
    tipo: { enum: ['login', 'recuperacion'] },
    ip: { bsonType: 'string', maxLength: 64 },
    usuario: { bsonType: 'string', maxLength: 100 },
    creadoEn: { bsonType: 'date' },
  },
}
