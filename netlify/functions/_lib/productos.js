/*
 * _lib/productos.js
 *
 * Lógica de productos que usa el panel (no la tienda).
 *
 * Quién lo usa: admin-productos, admin-stock y admin-descuentos.
 * Qué ofrece:
 *   - productoAdmin(doc, umbral, ahora): un producto con TODOS sus datos,
 *     más lo calculado (precio final, disponibilidad, alerta de stock).
 *   - calcularAlerta(doc, umbral): 'agotado', 'stock-bajo' o null.
 *   - generarSlugUnico(db, nombre, idPropio): un slug que no use otro producto.
 *   - siguienteOrdenDestacado(db): el próximo número de orden de destacados.
 *   - finDelDia(fecha): convierte "2026-12-31" en el fin de ese día en Argentina.
 */
import { generarSlug } from './slug.js'
import { calcularDisponibilidad, calcularPrecioFinal, porcentajeVigente } from './precios.js'

/**
 * Alerta de stock para el aviso del panel ("productos con stock bajo o
 * agotados"). Solo para los publicados: un borrador no está a la venta.
 * Con umbral 0 ("Últimas unidades" apagado) solo avisa los agotados.
 */
export function calcularAlerta(doc, umbral) {
  if (doc.estado !== 'publicado') return null
  if (doc.stock <= 0) return 'agotado'
  if (umbral > 0 && doc.stock <= umbral) return 'stock-bajo'
  return null
}

/**
 * Producto completo para el panel.
 * A diferencia de la tienda (_lib/catalogo.js), acá SÍ van el stock, el
 * estado y los public_id de las fotos: el panel los necesita y solo lo ve la
 * dueña con sesión iniciada.
 */
export function productoAdmin(doc, umbral, ahora) {
  const porcentaje = porcentajeVigente(doc.descuento, ahora)
  return {
    id: String(doc._id),
    slug: doc.slug,
    nombre: doc.nombre,
    frase: doc.frase ?? '',
    descripcion: doc.descripcion ?? '',
    categoria: doc.categoria,
    materialId: String(doc.materialId),
    coleccionId: doc.coleccionId ? String(doc.coleccionId) : null,
    precio: doc.precio,
    precioFinal: calcularPrecioFinal(doc.precio, doc.descuento, ahora),
    // El descuento tal como está guardado, aunque esté vencido (el panel lo
    // muestra para que la dueña sepa que existe), y si está vigente o no.
    descuento: doc.descuento ? { ...doc.descuento, vigente: porcentaje > 0 } : null,
    stock: doc.stock,
    modoDisponibilidad: doc.modoDisponibilidad,
    // Lo que vería la clienta, con el modo y el umbral actuales.
    disponibilidad: calcularDisponibilidad(doc.stock, doc.modoDisponibilidad, umbral),
    alerta: calcularAlerta(doc, umbral),
    estado: doc.estado,
    waterproof: doc.waterproof,
    destacado: doc.destacado,
    ordenDestacado: doc.ordenDestacado ?? null,
    fotos: [...(doc.fotos ?? [])].sort((a, b) => a.orden - b.orden),
    publicadoEn: doc.publicadoEn ?? null,
    creadoEn: doc.creadoEn,
    actualizadoEn: doc.actualizadoEn,
  }
}

/** Escapa un texto para usarlo literal dentro de una expresión regular. */
function escaparRegex(texto) {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Genera un slug que no esté usado por otro producto: si
 * "collar-de-perlas" ya existe, prueba "collar-de-perlas-2", "-3", etc.
 * `idPropio` es el _id del producto que se está editando (su propio slug no
 * cuenta como repetido). Devuelve '' si el nombre no tiene letras ni números.
 */
export async function generarSlugUnico(db, nombre, idPropio = null) {
  const base = generarSlug(nombre).slice(0, 90)
  if (!base) return ''

  // Todos los slugs que son la base o la base con un número al final.
  // SEGURIDAD: la base se escapa antes de armar la expresión regular, por si
  // tuviera caracteres especiales (en la práctica, un slug solo tiene letras,
  // números y guiones, pero escapar siempre es la regla).
  const usados = await db
    .collection('productos')
    .find(
      {
        slug: { $regex: `^${escaparRegex(base)}(-\\d+)?$` },
        ...(idPropio && { _id: { $ne: idPropio } }),
      },
      { projection: { slug: 1 } },
    )
    .toArray()

  const ocupados = new Set(usados.map((p) => p.slug))
  if (!ocupados.has(base)) return base
  let numero = 2
  while (ocupados.has(`${base}-${numero}`)) numero++
  return `${base}-${numero}`
}

/** El próximo número de orden para un producto que se marca como destacado (va al final). */
export async function siguienteOrdenDestacado(db) {
  const ultimo = await db
    .collection('productos')
    .find({ destacado: true, ordenDestacado: { $ne: null } })
    .sort({ ordenDestacado: -1 })
    .limit(1)
    .toArray()
  return (ultimo[0]?.ordenDestacado ?? 0) + 1
}

/**
 * Convierte una fecha "AAAA-MM-DD" en el FIN de ese día en Argentina, es
 * decir, las 00:00 del día siguiente a la hora de Argentina (UTC-3, sin
 * horario de verano). Así, un descuento "hasta el 31/12" vale todo el 31.
 * Devuelve null si la fecha no existe (por ejemplo, "2026-02-30").
 */
export function finDelDia(fecha) {
  const inicio = new Date(`${fecha}T00:00:00-03:00`)
  if (Number.isNaN(inicio.getTime())) return null
  // Comprueba que el día exista: JavaScript convierte "02-30" en "03-02" sin avisar.
  const enArgentina = new Date(inicio.getTime() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10)
  if (enArgentina !== fecha) return null
  return new Date(inicio.getTime() + 24 * 60 * 60 * 1000)
}
