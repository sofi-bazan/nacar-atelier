/*
 * tienda/componentes/Precio.jsx
 *
 * Precio de un producto. Con descuento vigente: el original tachado y el
 * final al lado (especificación).
 *
 * Uso: <Precio producto={producto} />
 * Recibe: el producto de la API (precio, precioFinal, descuento).
 * Devuelve: un <p> con el precio.
 */
import { formatearPrecio } from '../../compartido/formato.js'

export default function Precio({ producto, grande = false }) {
  const conDescuento = producto.descuento && producto.precioFinal < producto.precio
  return (
    <p className={`precio${grande ? ' precio--grande' : ''}`}>
      {conDescuento && (
        <>
          {/* El texto oculto aclara a los lectores de pantalla qué es cada número. */}
          <span className="solo-lector">Antes </span>
          <del className="precio__anterior">{formatearPrecio(producto.precio)}</del>
          <span className="solo-lector">, ahora </span>
        </>
      )}
      <span className="precio__final">{formatearPrecio(producto.precioFinal)}</span>
    </p>
  )
}
