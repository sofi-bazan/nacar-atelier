/*
 * App.jsx
 *
 * Define las rutas del sitio con React Router. El <BrowserRouter> está en
 * main.jsx (así los tests pueden usar un router de memoria).
 *
 * Rutas:
 *   Tienda (dentro de LayoutTienda: encabezado, pie y botón de consultas)
 *     /                  Inicio
 *     /catalogo          Catálogo con filtros (?categoria=&material=&coleccion=&q=&orden=)
 *     /producto/:slug    Ficha de producto
 *     /lista             Lista de consulta
 *     /cuida-tu-joya     Cuidados y fichas de materiales
 *     /como-comprar      Pasos, pagos, envíos, cambios y contacto
 *     /nosotras          La marca
 *     *                  Página no encontrada
 *   Panel (sin el layout de la tienda, carga diferida)
 *     /gestion/*
 */
import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import LayoutTienda from './tienda/LayoutTienda.jsx'
import Cargando from './compartido/componentes/Cargando.jsx'
import Inicio from './tienda/paginas/Inicio.jsx'
import Catalogo from './tienda/paginas/Catalogo.jsx'
import Producto from './tienda/paginas/Producto.jsx'
import Lista from './tienda/paginas/Lista.jsx'
import CuidaTuJoya from './tienda/paginas/CuidaTuJoya.jsx'
import ComoComprar from './tienda/paginas/ComoComprar.jsx'
import Nosotras from './tienda/paginas/Nosotras.jsx'
import NoEncontrada from './tienda/paginas/NoEncontrada.jsx'

// El panel se descarga recién cuando alguien entra a /gestion. Vite lo separa
// en su propio archivo JS, que la tienda nunca pide.
const Gestion = lazy(() => import('./gestion/Gestion.jsx'))

export default function App() {
  return (
    <Routes>
      {/* Ruta "padre" sin path: todas las de adentro comparten el layout. */}
      <Route element={<LayoutTienda />}>
        <Route path="/" element={<Inicio />} />
        <Route path="/catalogo" element={<Catalogo />} />
        <Route path="/producto/:slug" element={<Producto />} />
        <Route path="/lista" element={<Lista />} />
        <Route path="/cuida-tu-joya" element={<CuidaTuJoya />} />
        <Route path="/como-comprar" element={<ComoComprar />} />
        <Route path="/nosotras" element={<Nosotras />} />
        <Route path="*" element={<NoEncontrada />} />
      </Route>
      <Route
        path="/gestion/*"
        element={
          <Suspense fallback={<Cargando texto="Abriendo el panel…" pantallaCompleta />}>
            <Gestion />
          </Suspense>
        }
      />
    </Routes>
  )
}
