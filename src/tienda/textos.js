/*
 * tienda/textos.js
 *
 * Textos fijos de la tienda y textos por defecto de los que la dueña puede
 * editar desde el panel.
 *
 * Quién lo usa: las páginas y componentes de la tienda.
 *
 * Tono de la marca (especificación): voseo, primera persona del plural en
 * femenino, frases cortas y el detalle concreto del material.
 *
 * Los textos editables (TEXTOS_POR_DEFECTO) se guardan en la configuración,
 * en `textos`, con estos mismos nombres. Si la dueña todavía no cargó uno, se
 * usa el de acá. Varios son PROVISORIOS (a confirmar con ella).
 */

/** Categorías, en el orden en que se muestran. */
export const CATEGORIAS = [
  { valor: 'collares', nombre: 'Collares', singular: 'Collar' },
  { valor: 'pulseras', nombre: 'Pulseras', singular: 'Pulsera' },
  { valor: 'aros', nombre: 'Aros', singular: 'Aros' },
  { valor: 'anillos', nombre: 'Anillos', singular: 'Anillo' },
]

/** Nombre en singular de una categoría, para la etiqueta de cada pieza ("COLLAR"). */
export function nombreCategoria(valor) {
  return CATEGORIAS.find((c) => c.valor === valor)?.singular ?? valor
}

/** Texto de cada disponibilidad. En "consultar" no se muestra estado. */
export const TEXTO_DISPONIBILIDAD = {
  disponible: 'Disponible',
  ultimas: 'Últimas unidades',
  agotado: 'Agotado',
  consultar: '',
}

/** Texto de cada etiqueta sobre la foto ("oferta" se arma con el porcentaje). */
export const TEXTO_ETIQUETA = {
  nuevo: 'Nuevo',
  waterproof: 'Waterproof',
  ultimas: 'Últimas unidades',
  agotado: 'Agotado',
}

/** Órdenes del catálogo. */
export const ORDENES = [
  { valor: '', nombre: 'Más nuevas' },
  { valor: 'precio-asc', nombre: 'Menor precio' },
  { valor: 'precio-desc', nombre: 'Mayor precio' },
]

/** Lema de la marca (bio de Instagram). */
export const LEMA = 'Diseño delicado y atemporal'

/** Cierre del catálogo: pie de la ficha y de la página de cuidados. */
export const FRASE_CIERRE =
  'Que esta joya te acompañe en momentos lindos y te recuerde lo increíble que sos.'

/** Medios de pago aceptados (la venta se cierra por WhatsApp). */
export const MEDIOS_DE_PAGO = ['Efectivo', 'Transferencia', 'Mercado Pago']

/** Cuidados generales (del catálogo). */
export const CUIDADOS = [
  'Evitá el agua: no te duches ni nades con ella.',
  'Evitá el contacto con perfumes, cremas o alcohol.',
  'Guardala en un lugar seco.',
  'Limpiala suavemente con un paño seco para mantener su brillo.',
]

/**
 * Textos que la dueña puede cambiar desde el panel (configuración → textos).
 * Se separan en párrafos con una línea en blanco.
 */
export const TEXTOS_POR_DEFECTO = {
  // Inicio, debajo del lema.
  presentacion:
    'Accesorios con piedras naturales, perlas, cristales y acero, hechos en Mendoza. Lo simple a veces es MÁS.',
  // PROVISORIO: a reemplazar por el texto de la dueña.
  nosotras:
    'Somos Nacar Atelier, una marca de Mendoza que hace accesorios con piedras naturales, perlas, cristales y acero.\n\nSi algo nos caracteriza es la calidad y el amor a las piedras naturales. Elegimos cada pieza pensando en que la uses todos los días y te acompañe mucho tiempo.',
  // PROVISORIO: forma y costos de envío a confirmar.
  envios:
    'Hacemos envíos a todo el país. La forma y el costo del envío los coordinamos con vos por WhatsApp.',
  // PROVISORIO: condiciones exactas a confirmar.
  cambios:
    'Hacemos cambios, pero no devoluciones. Escribinos y te contamos las condiciones para cambiar tu pieza.',
}

/** Combina los textos de la configuración con los de por defecto (gana la configuración si no está vacía). */
export function combinarTextos(textosConfiguracion = {}) {
  const resultado = { ...TEXTOS_POR_DEFECTO }
  for (const [clave, texto] of Object.entries(textosConfiguracion)) {
    if (typeof texto === 'string' && texto.trim()) resultado[clave] = texto
  }
  return resultado
}
