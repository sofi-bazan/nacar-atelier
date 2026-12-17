/*
 * tienda/paginas/Nosotras.jsx  →  ruta /nosotras
 *
 * Presentación de la marca. El texto lo edita la dueña desde el panel
 * (configuración → textos → nosotras); mientras tanto, uno provisorio.
 * La foto es de la marca, en la Feria Andina (public/img/feria-1.jpeg).
 */
import Separador from '../../compartido/componentes/Separador.jsx'
import Parrafos from '../componentes/Parrafos.jsx'
import { useConfiguracion } from '../contexto/useTienda.js'
import { LEMA } from '../textos.js'

export default function Nosotras() {
  const { textos } = useConfiguracion()
  return (
    <div className="contenedor pagina-texto">
      <title>Nosotras · Nacar Atelier</title>
      <h1 className="pagina__titulo">Nosotras</h1>
      <p className="pagina__bajada">{LEMA}</p>
      <figure className="nosotras__foto">
        <img
          src="/img/feria-1.jpeg"
          alt="Las chicas de Nacar Atelier con su puesto en la Feria Andina"
          width="1200"
          height="1600"
          decoding="async"
        />
        <figcaption className="etiqueta">Feria Andina · Mujeres que hacen</figcaption>
      </figure>
      <Parrafos texto={textos.nosotras} />
      <Separador />
      <p className="cierre manuscrita">¡Gracias por elegirnos!</p>
    </div>
  )
}
