/*
 * tienda/LayoutTienda.jsx
 *
 * Estructura común de todas las páginas públicas: encabezado, contenido de
 * la página (Outlet), pie y botón flotante. También carga la configuración y
 * la lista de consulta (ProveedorTienda) y vuelve arriba al cambiar de página.
 *
 * Quién lo usa: App.jsx, como ruta "padre" de las páginas de la tienda.
 * El panel (/gestion) NO usa este layout.
 */
import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import ProveedorTienda from './contexto/ProveedorTienda.jsx'
import Encabezado from './componentes/Encabezado.jsx'
import Pie from './componentes/Pie.jsx'
import BotonConsulta from './componentes/BotonConsulta.jsx'
import './tienda.css'

/** Al cambiar de página, vuelve arriba (si no, la nueva página abre "a mitad de camino"). */
function VolverArriba() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

export default function LayoutTienda() {
  return (
    <ProveedorTienda>
      <VolverArriba />
      <Encabezado />
      {/* tabIndex -1: el link "Saltar al contenido" puede llevar el foco acá. */}
      <main id="contenido" className="contenido" tabIndex={-1}>
        <Outlet />
      </main>
      <Pie />
      <BotonConsulta />
    </ProveedorTienda>
  )
}
