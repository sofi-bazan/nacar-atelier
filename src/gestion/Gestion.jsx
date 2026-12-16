/*
 * Gestion.jsx  (VERSIÓN PROVISORIA — etapa 1)
 *
 * Punto de entrada del panel de administración. Este archivo (y todo lo que
 * importe) se carga de forma diferida con React.lazy desde App.jsx: el código
 * del panel no viaja en la tienda ni le suma peso a quien compra.
 *
 * En la etapa del panel acá van el login y las pantallas de gestión.
 *
 * Ruta: /gestion (no aparece en ningún botón de la tienda).
 * Recibe: nada. Devuelve: el panel.
 *
 * Importante: que la ruta no tenga botón NO es seguridad. La protección real
 * es el login, verificado en el servidor en cada endpoint admin-*.
 */
export default function Gestion() {
  return (
    <main className="contenedor" style={{ paddingBlock: 'var(--espacio-6)' }}>
      {/* SEGURIDAD: además del encabezado X-Robots-Tag de netlify.toml, se
          pide a los buscadores que no indexen el panel (React 19 sube este
          <meta> al <head> solo). Evita que la ruta aparezca en Google. */}
      <meta name="robots" content="noindex, nofollow" />
      <title>Gestión · Nacar Atelier</title>
      <h1>Gestión</h1>
      <p style={{ marginTop: 'var(--espacio-3)' }}>Panel en construcción.</p>
    </main>
  )
}
