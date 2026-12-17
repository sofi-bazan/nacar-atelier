/*
 * tienda/componentes/Etiquetas.jsx
 *
 * Etiquetas sobre la foto: Nuevo, -15 %, Waterproof, Últimas unidades, Agotado.
 * Las calcula la API (producto.etiquetas); acá solo se muestran.
 *
 * Uso: <Etiquetas producto={producto} />
 * Recibe: el producto de la API.
 * Devuelve: una lista de etiquetas, o nada si no tiene.
 */
import { TEXTO_ETIQUETA } from '../textos.js'

/** Texto de una etiqueta (la de oferta lleva el porcentaje). */
function texto(etiqueta, producto) {
  if (etiqueta === 'oferta') return `-${producto.descuento?.porcentaje ?? ''} %`
  return TEXTO_ETIQUETA[etiqueta] ?? etiqueta
}

export default function Etiquetas({ producto }) {
  if (!producto.etiquetas?.length) return null
  return (
    <ul className="etiquetas" aria-label="Etiquetas">
      {producto.etiquetas.map((etiqueta) => (
        <li key={etiqueta} className={`etiquetas__item etiquetas__item--${etiqueta}`}>
          {texto(etiqueta, producto)}
        </li>
      ))}
    </ul>
  )
}
