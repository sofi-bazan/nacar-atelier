/*
 * App.jsx
 *
 * Define las rutas del sitio con React Router. El <BrowserRouter> está en
 * main.jsx (así los tests pueden usar un router de memoria).
 *
 * Rutas actuales:
 *   /           Inicio de la tienda
 *   /gestion/*  Panel de administración (carga diferida)
 *   *           Página no encontrada
 *
 * Recibe: nada. Devuelve: la página que corresponde a la URL.
 */
import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import Inicio from './tienda/paginas/Inicio.jsx'
import NoEncontrada from './tienda/paginas/NoEncontrada.jsx'

// El panel se descarga recién cuando alguien entra a /gestion. Vite lo separa
// en su propio archivo JS, que la tienda nunca pide.
const Gestion = lazy(() => import('./gestion/Gestion.jsx'))

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Inicio />} />
      <Route
        path="/gestion/*"
        element={
          <Suspense fallback={<p className="contenedor">Cargando…</p>}>
            <Gestion />
          </Suspense>
        }
      />
      <Route path="*" element={<NoEncontrada />} />
    </Routes>
  )
}
