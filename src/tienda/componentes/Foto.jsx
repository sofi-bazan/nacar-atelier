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
 * Devuelve: un <div> cuadrado con la imagen.
 *
 * En la etapa 6 se suma la entrega optimizada de Cloudinary (tamaños y
 * formatos con srcset).
 */
import { IconoConcha } from '../../compartido/componentes/Iconos.jsx'

export default function Foto({ foto, alt, prioridad = false }) {
  if (!foto) {
    return (
      <div className="foto foto--vacia" role="img" aria-label={`${alt} (sin foto todavía)`}>
        <IconoConcha tamano={36} />
      </div>
    )
  }
  return (
    <div className="foto">
      <img
        src={foto.url}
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
