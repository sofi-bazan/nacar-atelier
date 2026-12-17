/*
 * tienda/componentes/GrillaProductos.jsx
 *
 * Grilla de tarjetas: 2 columnas en el celular, 3 o 4 en pantallas grandes.
 *
 * Uso: <GrillaProductos productos={lista} vacio="No hay piezas." />
 * Recibe: los productos y el texto para cuando no hay ninguno.
 * Devuelve: una lista <ul> de tarjetas, o el texto de vacío.
 */
import TarjetaProducto from './TarjetaProducto.jsx'

export default function GrillaProductos({ productos, vacio = 'No hay piezas para mostrar.' }) {
  if (productos.length === 0) return <p className="grilla__vacia">{vacio}</p>
  return (
    <ul className="grilla">
      {productos.map((producto, indice) => (
        <li key={producto.id}>
          {/* Las primeras 2 fotos se ven al entrar en el celular: se cargan sin esperar. */}
          <TarjetaProducto producto={producto} prioridad={indice < 2} />
        </li>
      ))}
    </ul>
  )
}
