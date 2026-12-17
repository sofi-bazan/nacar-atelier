/*
 * tienda/componentes/Encabezado.jsx
 *
 * Encabezado de la tienda: link para saltar al contenido, marca (concha y
 * nombre), navegación y acceso a la lista de consulta.
 *
 * En el celular no hay menú "hamburguesa": los links entran en una fila que
 * se puede deslizar, siempre a la vista (la mayoría entra desde Instagram y
 * no tiene que buscar un menú escondido).
 *
 * Recibe: nada. Devuelve: un <header>.
 */
import { Link, NavLink } from 'react-router-dom'
import { IconoConcha } from '../../compartido/componentes/Iconos.jsx'
import { useLista } from '../contexto/useTienda.js'

const SECCIONES = [
  ['/catalogo', 'Catálogo'],
  ['/cuida-tu-joya', 'Cuidá tu joya'],
  ['/como-comprar', 'Cómo comprar'],
  ['/nosotras', 'Nosotras'],
]

export default function Encabezado() {
  const { cantidadTotal } = useLista()
  return (
    <header className="encabezado">
      {/* Accesibilidad: con el teclado, el primer Tab ofrece saltar el menú. */}
      <a href="#contenido" className="saltar">
        Saltar al contenido
      </a>
      <div className="encabezado__barra contenedor">
        <Link to="/" className="marca" aria-label="Nacar Atelier, inicio">
          <span className="marca__concha">
            <IconoConcha tamano={26} />
          </span>
          <span className="marca__nombre">Nacar Atelier</span>
        </Link>
        <Link to="/lista" className="encabezado__lista">
          Mi lista
          {cantidadTotal > 0 && (
            <span className="encabezado__contador" aria-label={`, ${cantidadTotal} piezas`}>
              {cantidadTotal}
            </span>
          )}
        </Link>
      </div>
      <nav className="navegacion" aria-label="Secciones">
        <ul className="navegacion__lista contenedor">
          {SECCIONES.map(([ruta, nombre]) => (
            <li key={ruta}>
              <NavLink to={ruta} className="navegacion__link">
                {nombre}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  )
}
