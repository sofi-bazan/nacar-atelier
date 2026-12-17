/*
 * gestion/Gestion.jsx  →  /gestion/*
 *
 * Punto de entrada del panel de administración. Se carga de forma diferida
 * (React.lazy en App.jsx): el código del panel no viaja en la tienda.
 *
 * Qué hace:
 *   1. Al abrir, pregunta a la API si hay sesión (GET /api/admin-sesion).
 *   2. Sin sesión: muestra el login (u "Olvidé mi contraseña" / "Recuperar").
 *   3. Con sesión: el panel, con su menú y sus pantallas.
 *   4. Si algún pedido responde 401 (sesión vencida), vuelve al login.
 *
 * Importante: que la ruta no tenga botón en la tienda NO es seguridad. La
 * protección real es el login, verificado en el servidor en cada endpoint
 * admin-* (ver netlify/functions/_lib/auth.js y _lib/admin.js).
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { NavLink, Route, Routes, Link, useLocation } from 'react-router-dom'
import { IconoConcha } from '../compartido/componentes/Iconos.jsx'
import Cargando from '../compartido/componentes/Cargando.jsx'
import { pedirAdmin, alVencerSesion } from './api.js'
import { ContextoSesion, useSesion } from './sesion.js'
import { Login, Olvide, Recuperar } from './paginas/Acceso.jsx'
import Productos from './paginas/Productos.jsx'
import FormProducto from './paginas/FormProducto.jsx'
import Destacados from './paginas/Destacados.jsx'
import Colecciones from './paginas/Colecciones.jsx'
import Materiales from './paginas/Materiales.jsx'
import Tienda from './paginas/Tienda.jsx'
import Cuenta from './paginas/Cuenta.jsx'
import '../tienda/tienda.css'
import './gestion.css'

const SECCIONES = [
  ['/gestion', 'Productos', true],
  ['/gestion/destacados', 'Destacados'],
  ['/gestion/colecciones', 'Colecciones'],
  ['/gestion/materiales', 'Materiales'],
  ['/gestion/tienda', 'Datos de la tienda'],
  ['/gestion/cuenta', 'Cuenta'],
]

/** Estructura del panel con sesión: encabezado, menú y la pantalla actual. */
function LayoutPanel() {
  const { usuario, salir } = useSesion()
  const { pathname } = useLocation()
  /** Clase del link del menú: "Productos" también queda marcado al editar un producto. */
  const claseLink =
    (ruta) =>
    ({ isActive }) =>
      'panel__link' +
      (isActive || (ruta === '/gestion' && pathname.startsWith('/gestion/productos'))
        ? ' active'
        : '')
  return (
    <div className="panel">
      <header className="panel__barra">
        <div className="panel__marca">
          <IconoConcha tamano={22} />
          <span>Gestión</span>
        </div>
        <div className="panel__usuario">
          <a href="/" target="_blank" rel="noreferrer">
            Ver la tienda
          </a>
          <button type="button" className="link-boton" onClick={salir}>
            Salir
          </button>
        </div>
        <span className="solo-lector">Sesión de {usuario}</span>
      </header>
      <nav className="panel__menu" aria-label="Secciones del panel">
        <ul>
          {SECCIONES.map(([ruta, nombre, exacta]) => (
            <li key={ruta}>
              {/* `end`: "Productos" se marca solo en /gestion, no en todas las rutas de adentro. */}
              <NavLink to={ruta} end={exacta} className={claseLink(ruta)}>
                {nombre}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <main className="panel__contenido" id="contenido">
        <Routes>
          <Route index element={<Productos />} />
          <Route path="productos/nuevo" element={<FormProducto />} />
          <Route path="productos/:id" element={<FormProducto />} />
          <Route path="destacados" element={<Destacados />} />
          <Route path="colecciones" element={<Colecciones />} />
          <Route path="materiales" element={<Materiales />} />
          <Route path="tienda" element={<Tienda />} />
          <Route path="cuenta" element={<Cuenta />} />
          <Route
            path="*"
            element={
              <p>
                Esta sección no existe. <Link to="/gestion">Volver a productos</Link>.
              </p>
            }
          />
        </Routes>
      </main>
    </div>
  )
}

export default function Gestion() {
  // undefined: todavía no se sabe; null: sin sesión; texto: el usuario.
  const [usuario, setUsuario] = useState(undefined)
  const [motivo, setMotivo] = useState('')

  // 1. ¿Hay sesión abierta? (La cookie es HttpOnly: solo la API lo sabe.)
  useEffect(() => {
    let vigente = true
    pedirAdmin('/api/admin-sesion', { avisarVencimiento: false }).then(
      (datos) => vigente && setUsuario(datos.usuario),
      () => vigente && setUsuario(null),
    )
    return () => {
      vigente = false
    }
  }, [])

  // 4. Si un pedido responde 401, la sesión venció: se vuelve al login.
  useEffect(() => {
    alVencerSesion(() => {
      setUsuario(null)
      setMotivo('Tu sesión venció. Volvé a ingresar.')
    })
    return () => alVencerSesion(() => {})
  }, [])

  const ingresar = useCallback(async (nombre, password) => {
    const datos = await pedirAdmin('/api/admin-login', {
      metodo: 'POST',
      cuerpo: { usuario: nombre, password },
      // En el login, 401 es "contraseña incorrecta", no "sesión vencida".
      avisarVencimiento: false,
    })
    setMotivo('')
    setUsuario(datos.usuario)
  }, [])

  const salir = useCallback(async () => {
    await pedirAdmin('/api/admin-logout', { metodo: 'POST' }).catch(() => {})
    setMotivo('Cerraste la sesión.')
    setUsuario(null)
  }, [])

  const sesion = useMemo(() => ({ usuario, ingresar, salir }), [usuario, ingresar, salir])

  return (
    <ContextoSesion value={sesion}>
      {/* SEGURIDAD: que el panel no aparezca en buscadores (además del
          encabezado X-Robots-Tag de netlify.toml y de robots.txt). */}
      <meta name="robots" content="noindex, nofollow" />
      <title>Gestión · Nacar Atelier</title>
      <Routes>
        <Route path="olvide" element={<Olvide />} />
        <Route path="recuperar" element={<Recuperar />} />
        <Route
          path="*"
          element={
            usuario === undefined ? (
              <Cargando texto="Abriendo el panel…" pantallaCompleta />
            ) : usuario === null ? (
              <Login motivo={motivo} />
            ) : (
              <LayoutPanel />
            )
          }
        />
      </Routes>
    </ContextoSesion>
  )
}
