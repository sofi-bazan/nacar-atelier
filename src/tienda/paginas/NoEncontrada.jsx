/*
 * NoEncontrada.jsx
 *
 * Página para cualquier ruta que no existe (error 404 del lado del navegador).
 *
 * Ruta: cualquier ruta no definida en App.jsx.
 * Recibe: nada. Devuelve: un mensaje y un link al inicio.
 */
import { Link } from 'react-router-dom'
import Separador from '../../compartido/componentes/Separador.jsx'

export default function NoEncontrada() {
  return (
    <main className="contenedor" style={{ paddingBlock: 'var(--espacio-6)', textAlign: 'center' }}>
      <h1>Página no encontrada</h1>
      <Separador />
      <p>
        No encontramos lo que buscabas. <Link to="/">Volvé al inicio</Link>.
      </p>
    </main>
  )
}
