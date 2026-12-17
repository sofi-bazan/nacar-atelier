/*
 * tienda/componentes/Foto.jsx
 *
 * Foto de un producto sobre el fondo blanco cálido de la marca. Si el
 * producto no tiene fotos, muestra un marcador neutro con la concha.
 *
 * Uso: <Foto foto={producto.fotos[0]} alt="Collar de ágata natural" />
 * Recibe:
 *   foto       { url, ancho, alto } o undefined
 *   alt        texto alternativo (obligatorio: accesibilidad)
 *   prioridad  true para la foto principal visible al cargar (no se difiere)
 *   tamano     'tarjeta' (grillas, por defecto), 'grande' (ficha) o 'miniatura'
 * Devuelve: un <div> cuadrado con la imagen.
 *
 * Entrega optimizada (especificación): si la foto es de Cloudinary, se arma
 * un srcset con varios anchos y Cloudinary la manda en AVIF o WebP. "sizes" le
 * dice al navegador qué tan ancha se va a ver la foto en la pantalla, y con
 * eso elige la versión justa del srcset (ver compartido/cloudinary.js).
 */
import { IconoConcha } from '../../compartido/componentes/Iconos.jsx'
import { srcSetFoto, urlFoto } from '../../compartido/cloudinary.js'

/**
 * Anchos disponibles y ancho en pantalla de cada tamaño:
 *   tarjeta: la mitad del celular, un tercio o un cuarto en pantallas grandes.
 *   grande: todo el ancho en el celular, un poco más de la mitad en escritorio.
 */
const TAMANOS = {
  tarjeta: {
    anchos: [300, 400, 600, 800],
    sizes: '(min-width: 56rem) 25vw, (min-width: 40rem) 33vw, 50vw',
    porDefecto: 400,
  },
  grande: {
    anchos: [600, 800, 1200, 1600],
    sizes: '(min-width: 56rem) 55vw, 100vw',
    porDefecto: 800,
  },
  miniatura: { anchos: [120, 240], sizes: '64px', porDefecto: 120 },
}

export default function Foto({ foto, alt, prioridad = false, tamano = 'tarjeta' }) {
  if (!foto) {
    return (
      <div className="foto foto--vacia" role="img" aria-label={`${alt} (sin foto todavía)`}>
        <IconoConcha tamano={36} />
      </div>
    )
  }
  const medida = TAMANOS[tamano]
  // undefined si la foto no es de Cloudinary (las de muestra van tal cual).
  const srcSet = srcSetFoto(foto.url, medida.anchos)
  return (
    <div className="foto">
      <img
        src={urlFoto(foto.url, medida.porDefecto)}
        srcSet={srcSet}
        sizes={srcSet ? medida.sizes : undefined}
        alt={alt}
        // Ancho y alto reales: el navegador reserva el lugar antes de que
        // cargue y la página no "salta".
        width={foto.ancho}
        height={foto.alto}
        // Las fotos que no se ven al entrar se cargan recién al acercarse.
        loading={prioridad ? 'eager' : 'lazy'}
        decoding="async"
      />
    </div>
  )
}
