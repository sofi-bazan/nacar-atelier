/*
 * _lib/busqueda.js
 *
 * Convierte lo que escribe la clienta en el buscador en el texto que se le
 * pasa a la búsqueda de MongoDB ($text).
 *
 * Quién lo usa: productos.js, cuando llega el parámetro `q`.
 * Recibe: el texto buscado (ya validado: entre 2 y 60 caracteres).
 * Devuelve: un texto con las palabras útiles y sus variantes de singular y
 * plural, separadas por espacios; o '' si no quedó ninguna palabra útil.
 *
 * Por qué no se usa el idioma "spanish" del índice de texto: su algoritmo de
 * raíces (stemmer) trata "collar" como un verbo (como "cantar") y le da otra
 * raíz que a "collares", así que buscar "collares" no encontraba "Collar de
 * ágata". Tampoco une "aro" con "aros". Por eso el índice usa el idioma
 * "none" (sin raíces, pero igual ignora mayúsculas y tildes) y las variantes
 * se arman acá, con reglas simples que sí funcionan para estos nombres.
 *
 * Cómo busca MongoDB con varias palabras: devuelve los productos que tienen
 * CUALQUIERA de ellas, y les da más puntaje a los que tienen más. Por eso
 * se ordena por relevancia.
 */

/** Palabras muy comunes que no sirven para buscar (estarían en todo). */
const PALABRAS_VACIAS = new Set([
  'de',
  'del',
  'la',
  'las',
  'el',
  'los',
  'un',
  'una',
  'unos',
  'unas',
  'y',
  'o',
  'con',
  'en',
  'para',
  'por',
  'sin',
  'a',
  'al',
])

/** Máximo de palabras que se tienen en cuenta. */
const MAXIMO_PALABRAS = 6

/**
 * Variantes de singular y plural de una palabra:
 *   collares → collares, collar      collar → collar, collars, collares
 *   perlas   → perlas, perla         flor   → flor, flors, flores
 */
export function variantes(palabra) {
  const resultado = new Set([palabra])
  if (palabra.endsWith('es')) resultado.add(palabra.slice(0, -2))
  if (palabra.endsWith('s')) {
    resultado.add(palabra.slice(0, -1))
  } else {
    resultado.add(`${palabra}s`)
    resultado.add(`${palabra}es`)
  }
  // Variantes de menos de 2 letras no sirven ("es" → "").
  return [...resultado].filter((v) => v.length >= 2)
}

/** Arma el texto para $search a partir de lo que escribió la clienta. */
export function armarBusqueda(texto) {
  const palabras = texto
    .toLowerCase()
    // SEGURIDAD: se separa por todo lo que no sea letra o número. Así se
    // descartan las comillas y el guion, que en $text tienen un significado
    // especial (frase exacta y "excluir palabra"), y cualquier otro símbolo.
    .split(/[^\p{L}\p{N}]+/u)
    .filter((p) => p.length >= 2 && !PALABRAS_VACIAS.has(p))
    .slice(0, MAXIMO_PALABRAS)

  return [...new Set(palabras.flatMap(variantes))].join(' ')
}
