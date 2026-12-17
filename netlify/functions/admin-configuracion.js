/*
 * admin-configuracion.js  →  /api/admin-configuracion
 *
 * Datos de la tienda que edita la dueña: WhatsApp, Instagram, umbral de
 * "Últimas unidades" y textos. Exige sesión (ver _lib/admin.js).
 *
 *   GET    /api/admin-configuracion   todo (también el umbral, que la tienda no ve)
 *   PATCH  /api/admin-configuracion   cambiar uno o varios campos
 *
 * Recibe (JSON, todos opcionales, al menos uno):
 *   { whatsapp, instagram, umbralUltimasUnidades, textos }
 * Devuelve: 200 con la configuración completa, 400 si algo no es válido.
 */
import { json, datosInvalidos } from './_lib/respuestas.js'
import { crearHandlerAdmin } from './_lib/admin.js'
import { leerYValidar, esquemaConfiguracion } from './_lib/validacion.js'
import { leerConfiguracion, ID_CONFIGURACION } from './_lib/catalogo.js'

/**
 * Pasa un número de WhatsApp al formato internacional que usa wa.me (solo
 * dígitos, con 549 adelante para celulares de Argentina).
 *   "261 250-8683"        → "5492612508683"   (10 dígitos: número local)
 *   "+54 261 250 8683"    → "5492612508683"   (le falta el 9 de celular)
 *   "+54 9 261 250-8683"  → "5492612508683"
 * Devuelve '' si viene vacío, o null si no parece un número válido.
 */
export function normalizarWhatsapp(texto) {
  const digitos = texto.replace(/\D/g, '')
  if (digitos === '') return ''
  if (digitos.length === 10) return `549${digitos}`
  if (digitos.length === 12 && digitos.startsWith('54') && digitos[2] !== '9') {
    return `549${digitos.slice(2)}`
  }
  return /^[0-9]{10,15}$/.test(digitos) ? digitos : null
}

/** Usuario de Instagram sin @ ni la URL; null si no es válido. */
export function normalizarInstagram(texto) {
  const usuario = texto
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, '')
    .replace(/^@/, '')
    .replace(/\/+$/, '')
  return /^[A-Za-z0-9._]{0,30}$/.test(usuario) ? usuario : null
}

/** La configuración completa para el panel. */
function configuracionAdmin(c) {
  return {
    whatsapp: c.whatsapp,
    instagram: c.instagram,
    umbralUltimasUnidades: c.umbralUltimasUnidades,
    textos: c.textos,
  }
}

/** GET: la configuración actual (con valores por defecto si todavía no existe). */
async function ver({ db }) {
  return json(configuracionAdmin(await leerConfiguracion(db)))
}

/** PATCH: cambia los campos que vengan. */
async function cambiar({ req, db }) {
  const cuerpo = await leerYValidar(req, esquemaConfiguracion)
  if (cuerpo.respuesta) return cuerpo.respuesta
  const cambios = { ...cuerpo.datos }

  if ('whatsapp' in cambios) {
    const numero = normalizarWhatsapp(cambios.whatsapp)
    if (numero === null) return datosInvalidos('El número de WhatsApp no parece válido.')
    cambios.whatsapp = numero
  }
  if ('instagram' in cambios) {
    const usuario = normalizarInstagram(cambios.instagram)
    if (usuario === null) return datosInvalidos('El usuario de Instagram no parece válido.')
    cambios.instagram = usuario
  }

  const actual = await leerConfiguracion(db)
  // Los textos se COMBINAN con los que ya había: mandar solo { nosotras }
  // cambia ese texto y deja los demás como estaban.
  if (cambios.textos) cambios.textos = { ...actual.textos, ...cambios.textos }

  // Si el documento todavía no existe, se crea con los valores por defecto
  // para los campos que no vinieron (el validador de la base exige todos).
  const porDefecto = Object.fromEntries(
    Object.entries(configuracionAdmin(actual)).filter(([clave]) => !(clave in cambios)),
  )
  await db
    .collection('configuracion')
    .updateOne(
      { _id: ID_CONFIGURACION },
      { $set: { ...cambios, actualizadoEn: new Date() }, $setOnInsert: porDefecto },
      { upsert: true },
    )

  return json(configuracionAdmin(await leerConfiguracion(db)))
}

export default crearHandlerAdmin({ GET: ver, PATCH: cambiar })
