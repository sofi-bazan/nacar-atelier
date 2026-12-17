/*
 * tienda/paginas/ComoComprar.jsx  →  ruta /como-comprar
 *
 * Cómo comprar: los pasos (lista de consulta → WhatsApp → pago y envío),
 * los medios de pago, los envíos y los cambios. Los textos de envíos y
 * cambios los edita la dueña desde el panel.
 */
import { Link } from 'react-router-dom'
import Separador from '../../compartido/componentes/Separador.jsx'
import Parrafos from '../componentes/Parrafos.jsx'
import { useConfiguracion } from '../contexto/useTienda.js'
import { linkWhatsapp, MENSAJE_GENERAL } from '../whatsapp.js'
import { MEDIOS_DE_PAGO } from '../textos.js'

export default function ComoComprar() {
  const { textos, whatsapp, instagram } = useConfiguracion()
  const enlace = linkWhatsapp(whatsapp, MENSAJE_GENERAL)
  return (
    <div className="contenedor pagina-texto">
      <title>Cómo comprar · Nacar Atelier</title>
      <h1 className="pagina__titulo">Cómo comprar</h1>

      <ol className="pasos">
        <li>
          <h2 className="pasos__titulo">Elegí tus piezas</h2>
          <p>
            Mirá el <Link to="/catalogo">catálogo</Link> y sumá a tu lista las que te gusten.
          </p>
        </li>
        <li>
          <h2 className="pasos__titulo">Consultanos por WhatsApp</h2>
          <p>Desde tu lista, un solo mensaje con todas las piezas y el total estimado.</p>
        </li>
        <li>
          <h2 className="pasos__titulo">Coordinamos el pago y el envío</h2>
          <p>Te confirmamos precio y disponibilidad, y acordamos cómo te llega.</p>
        </li>
      </ol>

      <Separador />

      <section aria-labelledby="titulo-pagos">
        <h2 id="titulo-pagos" className="seccion__titulo">
          Medios de pago
        </h2>
        <ul className="medios">
          {MEDIOS_DE_PAGO.map((medio) => (
            <li key={medio}>{medio}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="titulo-envios">
        <h2 id="titulo-envios" className="seccion__titulo">
          Envíos
        </h2>
        <Parrafos texto={textos.envios} />
      </section>

      <section aria-labelledby="titulo-cambios">
        <h2 id="titulo-cambios" className="seccion__titulo">
          Cambios
        </h2>
        <Parrafos texto={textos.cambios} />
      </section>

      <Separador />

      <section className="contacto" aria-labelledby="titulo-contacto">
        <h2 id="titulo-contacto" className="manuscrita contacto__titulo">
          ¿Tenés alguna consulta?
        </h2>
        <p>Escribinos por WhatsApp o IG.</p>
        <p className="contacto__links">
          {enlace && (
            <a href={enlace} target="_blank" rel="noreferrer" className="boton boton--principal">
              Escribinos por WhatsApp
            </a>
          )}
          <a
            href={`https://www.instagram.com/${instagram}/`}
            target="_blank"
            rel="noreferrer"
            className="boton boton--secundario"
          >
            @{instagram}
          </a>
        </p>
      </section>
    </div>
  )
}
