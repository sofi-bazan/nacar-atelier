/*
 * compartido/componentes/Cargando.jsx
 *
 * Indicador de carga, igual en la tienda y en el panel: un círculo fino que
 * gira (en el dorado de la marca) y un texto que dice qué se está cargando.
 * Así nunca queda la pantalla en blanco sin saber si la página se trabó.
 *
 * Uso:
 *   <Cargando />                                  "Cargando…"
 *   <Cargando texto="Cargando productos…" />
 *   <Cargando pantallaCompleta />                 centrado en toda la pantalla
 *
 * Accesibilidad: role="status" hace que los lectores de pantalla anuncien el
 * texto. El círculo es decorativo (aria-hidden). Con "reducir movimiento"
 * activado en el sistema, el círculo no gira (ver base.css), pero el texto
 * sigue ahí.
 */
export default function Cargando({ texto = 'Cargando…', pantallaCompleta = false }) {
  return (
    <div className={`cargando${pantallaCompleta ? ' cargando--pantalla' : ''}`} role="status">
      <span className="cargando__circulo" aria-hidden="true" />
      <span className="cargando__texto">{texto}</span>
    </div>
  )
}
