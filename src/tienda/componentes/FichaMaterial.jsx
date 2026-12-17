/*
 * tienda/componentes/FichaMaterial.jsx
 *
 * Ficha de un material, como las placas del Instagram de la marca:
 * durabilidad, color, resistencia al agua, ideal para y cuidados.
 * Las filas vacías no se muestran.
 *
 * Uso: <FichaMaterial material={material} />
 * Recibe: un material de /api/materiales o el de /api/producto.
 * Devuelve: una lista de definiciones (<dl>).
 */

const FILAS = [
  ['durabilidad', 'Durabilidad'],
  ['color', 'Color'],
  ['resistenciaAgua', 'Resistencia al agua'],
  ['idealPara', 'Ideal para'],
  ['cuidados', 'Cuidados'],
]

export default function FichaMaterial({ material, conTitulo = true }) {
  const filas = FILAS.filter(([clave]) => material[clave]?.trim())
  return (
    <section className="ficha-material" aria-label={`Ficha del material: ${material.nombre}`}>
      {conTitulo && <h3 className="ficha-material__titulo">{material.nombre}</h3>}
      {filas.length > 0 ? (
        <dl>
          {filas.map(([clave, nombre]) => (
            <div key={clave} className="ficha-material__fila">
              <dt className="etiqueta">{nombre}</dt>
              <dd>{material[clave]}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p>Pronto vamos a sumar la ficha de este material.</p>
      )}
    </section>
  )
}
