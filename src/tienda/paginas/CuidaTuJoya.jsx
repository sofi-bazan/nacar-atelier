/*
 * tienda/paginas/CuidaTuJoya.jsx  →  ruta /cuida-tu-joya
 *
 * Los cuidados del catálogo y la ficha de cada material (las placas del
 * posteo fijado de Instagram), con una nota aparte para las piezas waterproof.
 *
 * Datos: /api/materiales
 */
import { useDatos } from '../../compartido/useDatos.js'
import Separador from '../../compartido/componentes/Separador.jsx'
import { IconoGota } from '../../compartido/componentes/Iconos.jsx'
import FichaMaterial from '../componentes/FichaMaterial.jsx'
import { Cargando, MensajeError } from '../componentes/Estado.jsx'
import { CUIDADOS, FRASE_CIERRE } from '../textos.js'

export default function CuidaTuJoya() {
  const { datos: materiales, error, cargando } = useDatos('/api/materiales')
  return (
    <div className="contenedor pagina-texto">
      <title>Cuidá tu joya · Nacar Atelier</title>
      <h1 className="pagina__titulo">Cuidá tu joya</h1>
      <p className="pagina__bajada">
        Para nosotras es importante que conozcan los materiales con los que trabajamos.
      </p>

      <ol className="cuidados">
        {CUIDADOS.map((cuidado) => (
          <li key={cuidado}>{cuidado}</li>
        ))}
      </ol>

      <p className="nota">
        <IconoGota /> Las piezas <strong>waterproof</strong> (por ejemplo, las de acero blanco) sí
        resisten el agua: lo vas a ver indicado en cada una.
      </p>

      <Separador />

      <h2 className="seccion__titulo">Los materiales</h2>
      {cargando && <Cargando texto="Cargando los materiales…" />}
      {error && <MensajeError error={error} />}
      {materiales && (
        <div className="fichas">
          {materiales.map((material) => (
            <FichaMaterial key={material.id} material={material} />
          ))}
        </div>
      )}

      <Separador />
      <p className="cierre manuscrita">{FRASE_CIERRE}</p>
    </div>
  )
}
