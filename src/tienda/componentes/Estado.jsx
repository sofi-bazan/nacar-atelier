/*
 * tienda/componentes/Estado.jsx
 *
 * Mensajes de "cargando" y de error, iguales en toda la tienda.
 *
 * Uso:
 *   <Cargando />                 indicador de carga común (compartido/componentes/Cargando.jsx)
 *   <EsqueletoGrilla cantidad={4} />   tarjetas vacías mientras cargan las piezas
 *   <MensajeError error={error} />
 *
 * Cargando y EsqueletoGrilla usan role="status" para que los lectores de
 * pantalla anuncien que se está cargando; MensajeError usa role="alert".
 */
export { default as Cargando } from '../../compartido/componentes/Cargando.jsx'

/**
 * "Esqueleto" de una grilla: bloques del tamaño de las tarjetas, en arena,
 * mientras llegan los datos. Así la página no salta cuando aparecen las
 * piezas, y se entiende enseguida qué va a haber ahí.
 */
export function EsqueletoGrilla({ cantidad = 4, texto = 'Cargando piezas…' }) {
  return (
    <div role="status">
      <span className="solo-lector">{texto}</span>
      <ul className="grilla" aria-hidden="true">
        {Array.from({ length: cantidad }, (_, indice) => (
          <li key={indice} className="esqueleto">
            <div className="esqueleto__foto" />
            <div className="esqueleto__linea esqueleto__linea--corta" />
            <div className="esqueleto__linea" />
            <div className="esqueleto__linea esqueleto__linea--corta" />
          </li>
        ))}
      </ul>
    </div>
  )
}

export function MensajeError({ error }) {
  return (
    <p className="estado estado--error" role="alert">
      {error?.message ?? 'Ocurrió un error. Probá de nuevo en un rato.'}
    </p>
  )
}
