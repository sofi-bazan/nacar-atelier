/*
 * tienda/componentes/Pie.jsx
 *
 * Pie de la tienda con el contacto (WhatsApp e Instagram), los medios de
 * pago y la firma de la marca.
 *
 * Recibe: nada. Devuelve: un <footer>.
 */
import { Link } from 'react-router-dom'
import { IconoConcha } from '../../compartido/componentes/Iconos.jsx'
import Separador from '../../compartido/componentes/Separador.jsx'
import { useConfiguracion } from '../contexto/useTienda.js'
import { linkWhatsapp, MENSAJE_GENERAL } from '../whatsapp.js'
import { LEMA, MEDIOS_DE_PAGO } from '../textos.js'

export default function Pie() {
  const { whatsapp, instagram } = useConfiguracion()
  const enlaceWhatsapp = linkWhatsapp(whatsapp, MENSAJE_GENERAL)
  return (
    <footer className="pie" id="contacto">
      <Separador />
      <div className="contenedor pie__contenido">
        <p className="manuscrita pie__pregunta">¿Tenés alguna consulta?</p>
        <p>Escribinos por WhatsApp o IG.</p>
        <ul className="pie__contacto">
          {enlaceWhatsapp && (
            <li>
              <a href={enlaceWhatsapp} target="_blank" rel="noreferrer">
                WhatsApp
              </a>
            </li>
          )}
          <li>
            <a href={`https://www.instagram.com/${instagram}/`} target="_blank" rel="noreferrer">
              @{instagram}
            </a>
          </li>
        </ul>
        <p className="etiqueta pie__dato">Mendoza · Envíos a todo el país</p>
        <p className="etiqueta pie__dato">{MEDIOS_DE_PAGO.join(' · ')}</p>
        <p className="pie__links">
          <Link to="/como-comprar">Cómo comprar</Link>
          <Link to="/cuida-tu-joya">Cuidá tu joya</Link>
        </p>
        <p className="pie__firma">
          <span className="pie__concha">
            <IconoConcha tamano={22} titulo="Nacar Atelier" />
          </span>
          <span className="pie__lema">{LEMA}</span>
        </p>
      </div>
    </footer>
  )
}
