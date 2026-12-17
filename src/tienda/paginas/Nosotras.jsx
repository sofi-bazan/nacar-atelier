/*
 * tienda/paginas/Nosotras.jsx  →  ruta /nosotras
 *
 * Presentación de la marca. El texto lo edita la dueña desde el panel
 * (configuración → textos → nosotras); mientras tanto, uno provisorio.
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
      <Parrafos texto={textos.nosotras} />
      <Separador />
      <p className="cierre manuscrita">¡Gracias por elegirnos!</p>
    </div>
  )
}
