/*
 * tienda/componentes/TarjetaProducto.jsx
 *
 * Tarjeta de una pieza en el catálogo y en el inicio: foto, etiquetas,
 * categoría, nombre y precio. Toda la tarjeta es un link a la ficha.
 * Las agotadas se ven en gris (especificación).
 *
 * Uso: <TarjetaProducto producto={producto} />
 * Recibe: el producto de /api/productos.
 * Devuelve: un <article>.
 *
 * El nombre se muestra como texto: React lo escapa, así que un nombre como
 * "<script>…" se ve tal cual y no se ejecuta (checklist de seguridad).
 */
import { Link } from 'react-router-dom'
import Foto from './Foto.jsx'
import Etiquetas from './Etiquetas.jsx'
import Precio from './Precio.jsx'
import { nombreCategoria } from '../textos.js'

export default function TarjetaProducto({ producto, prioridad = false }) {
  const agotado = producto.disponibilidad === 'agotado'
  return (
    <article className={`tarjeta${agotado ? ' tarjeta--agotada' : ''}`}>
      <Link to={`/producto/${producto.slug}`} className="tarjeta__link">
        <div className="tarjeta__foto">
          <Foto foto={producto.fotos[0]} alt={producto.nombre} prioridad={prioridad} />
          <Etiquetas producto={producto} />
        </div>
        <p className="etiqueta tarjeta__categoria">{nombreCategoria(producto.categoria)}</p>
        <h3 className="tarjeta__nombre">{producto.nombre}</h3>
        <Precio producto={producto} />
      </Link>
    </article>
  )
}
