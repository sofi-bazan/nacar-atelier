/*
 * tienda/paginas/NoEncontrada.jsx
 *
 * Página para una ruta que no existe, o una pieza que ya no está a la venta
 * (un link viejo compartido por Instagram, por ejemplo).
 *
 * Ruta: cualquier ruta no definida en App.jsx; también la usa Producto.jsx.
 * Recibe: nada. Devuelve: un mensaje con links al catálogo y al inicio.
 */
import { Link } from 'react-router-dom'
import Separador from '../../compartido/componentes/Separador.jsx'

export default function NoEncontrada() {
  return (
    <div className="contenedor pagina-texto no-encontrada">
      <title>No encontrada · Nacar Atelier</title>
      <h1 className="pagina__titulo">Página no encontrada</h1>
      <Separador />
      <p>
        No encontramos lo que buscabas. Puede que la pieza ya no esté a la venta.{' '}
        <Link to="/catalogo">Mirá el catálogo</Link> o <Link to="/">volvé al inicio</Link>.
      </p>
    </div>
  )
}
