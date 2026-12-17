/*
 * tienda/componentes/Estado.jsx
 *
 * Mensajes de "cargando" y de error, iguales en toda la tienda.
 *
 * Uso:
 *   <Cargando />
 *   <MensajeError error={error} />
 *
 * Cargando usa role="status" para que los lectores de pantalla lo anuncien;
 * MensajeError usa role="alert".
 */
export function Cargando({ texto = 'Cargando…' }) {
  return (
    <p className="estado estado--cargando" role="status">
      {texto}
    </p>
  )
}

export function MensajeError({ error }) {
  return (
    <p className="estado estado--error" role="alert">
      {error?.message ?? 'Ocurrió un error. Probá de nuevo en un rato.'}
    </p>
  )
}
