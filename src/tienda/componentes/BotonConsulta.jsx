/*
 * tienda/componentes/BotonConsulta.jsx
 *
 * Botón flotante, siempre a mano (especificación: "el botón de WhatsApp
 * siempre a mano").
 *   - Si la lista tiene piezas: "Mi lista (n)" y lleva a la lista.
 *   - Si está vacía: "Escribinos" y abre el chat de WhatsApp.
 * En la página de la lista no aparece (ahí está el botón grande de consultar),
 * y en la ficha de producto tampoco mientras la lista esté vacía (la ficha ya
 * tiene su propio "Consultar por WhatsApp" y se pisarían).
 *
 * Recibe: nada. Devuelve: un link flotante, o nada.
 */
import { Link, useLocation } from 'react-router-dom'
import { IconoMensaje } from '../../compartido/componentes/Iconos.jsx'
import { useConfiguracion, useLista } from '../contexto/useTienda.js'
import { linkWhatsapp, MENSAJE_GENERAL } from '../whatsapp.js'

export default function BotonConsulta() {
  const { pathname } = useLocation()
  const { whatsapp } = useConfiguracion()
  const { cantidadTotal } = useLista()

  if (pathname === '/lista') return null
  if (pathname.startsWith('/producto/') && cantidadTotal === 0) return null

  if (cantidadTotal > 0) {
    return (
      <Link to="/lista" className="boton-flotante">
        <IconoMensaje />
        <span>
          Mi lista <span className="boton-flotante__numero">({cantidadTotal})</span>
        </span>
      </Link>
    )
  }

  const enlace = linkWhatsapp(whatsapp, MENSAJE_GENERAL)
  if (!enlace) return null
  return (
    <a href={enlace} target="_blank" rel="noreferrer" className="boton-flotante">
      <IconoMensaje />
      <span>Escribinos</span>
    </a>
  )
}
