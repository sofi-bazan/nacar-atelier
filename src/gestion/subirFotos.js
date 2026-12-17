/*
 * gestion/subirFotos.js
 *
 * Prepara y sube las fotos de los productos, desde el navegador del panel.
 *
 * Quién lo usa: la sección "Fotos" de FormProducto.jsx.
 * Qué ofrece:
 *   - MAXIMO_FOTOS: 5 por producto (especificación).
 *   - comprimirFoto(archivo): la achica y la pasa a JPEG antes de subirla.
 *   - subirFoto(archivo, alProgresar): la sube directo a Cloudinary con la
 *     firma de la API y devuelve su public_id.
 *
 * Por qué se comprime en el navegador (especificación): las fotos del iPhone
 * pesan entre 3 y 8 MB y miden unos 4000 px. Achicadas a 2000 px en JPEG al
 * 85 % quedan en unos 300 a 600 KB, sin diferencia visible: la subida desde
 * el celular es rápida y ocupan poco del plan gratis de Cloudinary.
 */
import { pedirAdmin } from './api.js'

export const MAXIMO_FOTOS = 5

/** Lado más largo después de comprimir. */
const LADO_MAXIMO = 2000
/** Calidad del JPEG (0 a 1). */
const CALIDAD = 0.85
/** Peso máximo del archivo ORIGINAL que se acepta elegir. */
const MAXIMO_ORIGINAL = 25 * 1024 * 1024

/** true si el archivo parece una foto (incluye HEIC, que a veces llega sin tipo). */
function esFoto(archivo) {
  return archivo.type.startsWith('image/') || /\.(heic|heif)$/i.test(archivo.name)
}

/**
 * Achica la foto a 2000 px del lado más largo y la convierte a JPEG al 85 %.
 * Devuelve un File listo para subir.
 *
 * SEGURIDAD / privacidad: al redibujar la foto en un canvas y volver a
 * codificarla, se pierden los metadatos EXIF, incluida la UBICACIÓN GPS donde
 * se sacó la foto (por ejemplo, la casa de la dueña). La especificación pide
 * borrarlos.
 *
 * HEIC: Safari del iPhone convierte las fotos a JPEG al elegirlas. Si llega
 * un HEIC que el navegador no puede leer (por ejemplo, en Chrome de Windows),
 * se sube el original y Cloudinary lo convierte al mostrarlo.
 */
export async function comprimirFoto(archivo) {
  if (!esFoto(archivo)) throw new Error(`«${archivo.name}» no es una foto.`)
  if (archivo.size > MAXIMO_ORIGINAL)
    throw new Error(`«${archivo.name}» es demasiado pesada (máximo 25 MB).`)

  let imagen
  try {
    // imageOrientation: respeta la rotación que indica la foto (si no, las
    // fotos verticales del celular podrían quedar acostadas).
    imagen = await createImageBitmap(archivo, { imageOrientation: 'from-image' })
  } catch {
    return archivo // el navegador no la puede leer (HEIC): va el original
  }

  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.width, imagen.height))
  const lienzo = document.createElement('canvas')
  lienzo.width = Math.round(imagen.width * escala)
  lienzo.height = Math.round(imagen.height * escala)
  lienzo.getContext('2d').drawImage(imagen, 0, 0, lienzo.width, lienzo.height)
  imagen.close()

  const blob = await new Promise((resolver) => lienzo.toBlob(resolver, 'image/jpeg', CALIDAD))
  if (!blob) return archivo
  const nombre = archivo.name.replace(/\.[^.]+$/, '') || 'foto'
  return new File([blob], `${nombre}.jpg`, { type: 'image/jpeg' })
}

/**
 * Sube una foto directo a Cloudinary y devuelve su public_id.
 * `alProgresar(fraccion)` recibe de 0 a 1 mientras sube.
 *
 * Usa XMLHttpRequest en vez de fetch porque fetch no informa el progreso de
 * una subida, y en el celular conviene ver cuánto falta.
 *
 * SEGURIDAD: primero pide la firma a la API (solo se da con sesión). La
 * clave secreta de Cloudinary nunca pasa por acá: solo la firma, que sirve
 * para esta carpeta, estos formatos y unos minutos.
 */
export async function subirFoto(archivo, alProgresar = () => {}) {
  const firma = await pedirAdmin('/api/cloudinary-firma', { metodo: 'POST' })

  const datos = new FormData()
  datos.append('file', archivo)
  datos.append('api_key', firma.clave)
  datos.append('timestamp', firma.timestamp)
  datos.append('folder', firma.folder)
  datos.append('allowed_formats', firma.allowed_formats)
  datos.append('signature', firma.firma)

  return new Promise((resolver, rechazar) => {
    const pedido = new XMLHttpRequest()
    pedido.open('POST', `https://api.cloudinary.com/v1_1/${firma.nube}/image/upload`)
    pedido.upload.onprogress = (evento) => {
      if (evento.lengthComputable) alProgresar(evento.loaded / evento.total)
    }
    pedido.onload = () => {
      let respuesta = null
      try {
        respuesta = JSON.parse(pedido.responseText)
      } catch {
        // respuesta no JSON: se trata como error abajo
      }
      if (pedido.status >= 200 && pedido.status < 300 && respuesta?.public_id) {
        resolver(respuesta.public_id)
      } else {
        rechazar(
          new Error(
            respuesta?.error?.message
              ? `Cloudinary: ${respuesta.error.message}`
              : 'No se pudo subir la foto.',
          ),
        )
      }
    }
    pedido.onerror = () => rechazar(new Error('No se pudo subir la foto. Revisá tu conexión.'))
    pedido.send(datos)
  })
}
