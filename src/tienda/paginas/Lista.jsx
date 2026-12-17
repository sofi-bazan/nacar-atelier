/*
 * tienda/paginas/Lista.jsx  →  ruta /lista
 *
 * Lista de consulta: las piezas que juntó la clienta, con cantidades, un
 * total estimado y el botón para consultar por todas en un solo mensaje de
 * WhatsApp. No descuenta stock ni guarda pedidos (especificación).
 *
 * Al abrirla, se vuelven a pedir los productos a la API: los precios o la
 * disponibilidad pueden haber cambiado desde que se sumaron. Las piezas que
 * se agotaron o ya no están quedan marcadas y no entran en el mensaje.
 */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { pedirJson } from '../../compartido/api.js'
import { formatearPrecio } from '../../compartido/formato.js'
import { IconoCerrar, IconoMas, IconoMenos } from '../../compartido/componentes/Iconos.jsx'
import Foto from '../componentes/Foto.jsx'
import { useConfiguracion, useLista } from '../contexto/useTienda.js'
import { linkWhatsapp, mensajeLista, totalEstimado } from '../whatsapp.js'
import { MAXIMO_POR_PIEZA } from '../lista.js'

export default function Lista() {
  const { whatsapp } = useConfiguracion()
  const { items, cambiarCantidad, quitar, vaciar, actualizar } = useLista()
  // Estado actualizado de cada pieza: id → 'disponible' | 'agotado' | 'no-esta'.
  // null mientras no se pudo comprobar.
  const [estados, setEstados] = useState(null)
  const [sinConexion, setSinConexion] = useState(false)

  // Al abrir la lista, se actualizan precios y disponibilidad (sin caché).
  useEffect(() => {
    let vigente = true
    pedirJson('/api/productos')
      .then((productos) => {
        if (!vigente) return
        const porId = new Map(productos.map((p) => [p.id, p]))
        actualizar(porId)
        setEstados(
          new Map(
            productos.map((p) => [p.id, p.disponibilidad === 'agotado' ? 'agotado' : 'disponible']),
          ),
        )
      })
      .catch(() => vigente && setSinConexion(true))
    return () => {
      vigente = false
    }
  }, [actualizar])

  /** Estado de una pieza: si no está en la respuesta de la API, ya no está a la venta. */
  const estadoDe = (id) => (estados ? (estados.get(id) ?? 'no-esta') : 'disponible')
  const disponibles = items.filter((i) => estadoDe(i.id) === 'disponible')
  const enlace = linkWhatsapp(whatsapp, mensajeLista(disponibles))

  if (items.length === 0) {
    return (
      <div className="contenedor lista lista--vacia">
        <title>Mi lista · Nacar Atelier</title>
        <h1 className="pagina__titulo">Mi lista</h1>
        <p>Tu lista está vacía. Sumá las piezas que te gusten y consultanos por todas juntas.</p>
        <Link to="/catalogo" className="boton boton--principal">
          Ver el catálogo
        </Link>
      </div>
    )
  }

  return (
    <div className="contenedor lista">
      <title>Mi lista · Nacar Atelier</title>
      <h1 className="pagina__titulo">Mi lista</h1>

      {sinConexion && (
        <p className="estado" role="status">
          No pudimos actualizar los precios. Te mostramos los que tenías guardados.
        </p>
      )}

      <ul className="lista__items">
        {items.map((item) => {
          const estado = estadoDe(item.id)
          const noDisponible = estado !== 'disponible'
          return (
            <li
              key={item.id}
              className={`lista__item${noDisponible ? ' lista__item--no-disponible' : ''}`}
            >
              <Link
                to={`/producto/${item.slug}`}
                className="lista__foto"
                tabIndex={-1}
                aria-hidden="true"
              >
                <Foto
                  foto={item.foto ? { url: item.foto, ancho: 120, alto: 120 } : undefined}
                  alt=""
                  tamano="miniatura"
                />
              </Link>
              <div className="lista__datos">
                <Link to={`/producto/${item.slug}`} className="lista__nombre">
                  {item.nombre}
                </Link>
                {noDisponible ? (
                  <p className="lista__aviso">
                    {estado === 'agotado' ? 'Se agotó.' : 'Ya no está a la venta.'} No la incluimos
                    en la consulta.
                  </p>
                ) : (
                  <p className="lista__precio">
                    {formatearPrecio(item.precioFinal)}
                    {item.cantidad > 1 && (
                      <span className="lista__subtotal">
                        {' '}
                        · {formatearPrecio(item.precioFinal * item.cantidad)}
                      </span>
                    )}
                  </p>
                )}
                {!noDisponible && (
                  <div className="cantidad" role="group" aria-label={`Cantidad de ${item.nombre}`}>
                    <button
                      type="button"
                      className="cantidad__boton"
                      onClick={() => cambiarCantidad(item.id, item.cantidad - 1)}
                      disabled={item.cantidad <= 1}
                      aria-label="Una menos"
                    >
                      <IconoMenos />
                    </button>
                    <span className="cantidad__numero" aria-live="polite">
                      {item.cantidad}
                    </span>
                    <button
                      type="button"
                      className="cantidad__boton"
                      onClick={() => cambiarCantidad(item.id, item.cantidad + 1)}
                      disabled={item.cantidad >= MAXIMO_POR_PIEZA}
                      aria-label="Una más"
                    >
                      <IconoMas />
                    </button>
                  </div>
                )}
              </div>
              <button
                type="button"
                className="lista__quitar"
                onClick={() => quitar(item.id)}
                aria-label={`Quitar ${item.nombre} de la lista`}
              >
                <IconoCerrar />
              </button>
            </li>
          )
        })}
      </ul>

      <div className="lista__total">
        <p className="etiqueta">Total estimado</p>
        <p className="lista__total-precio">{formatearPrecio(totalEstimado(disponibles))}</p>
      </div>
      <p className="lista__aclaracion">
        Es un total estimado. El precio, la disponibilidad y el envío te los confirmamos por
        WhatsApp.
      </p>

      <div className="lista__acciones">
        {enlace && disponibles.length > 0 && (
          <a href={enlace} target="_blank" rel="noreferrer" className="boton boton--principal">
            Consultar por WhatsApp
          </a>
        )}
        <button type="button" className="link-boton" onClick={vaciar}>
          Vaciar la lista
        </button>
      </div>
    </div>
  )
}
