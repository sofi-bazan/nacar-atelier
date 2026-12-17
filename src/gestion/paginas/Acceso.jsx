/*
 * gestion/paginas/Acceso.jsx
 *
 * Pantallas para entrar al panel (sin sesión):
 *   - Login              /gestion (cualquier ruta, si no hay sesión)
 *   - Olvide             /gestion/olvide       pide el mail de recuperación
 *   - Recuperar          /gestion/recuperar#token=…   elige la contraseña nueva
 *
 * Usan los endpoints admin-login y admin-recuperar.
 */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { IconoConcha } from '../../compartido/componentes/Iconos.jsx'
import { pedirAdmin } from '../api.js'
import { useSesion } from '../sesion.js'
import { Aviso, BotonCargando, Campo } from '../componentes.jsx'

/** Marco común de las pantallas de acceso: la concha, el título y el contenido centrado. */
function MarcoAcceso({ titulo, children }) {
  return (
    <main className="acceso">
      <div className="acceso__caja">
        <span className="acceso__concha">
          <IconoConcha tamano={34} />
        </span>
        <p className="etiqueta acceso__marca">Nacar Atelier · Gestión</p>
        <h1 className="acceso__titulo">{titulo}</h1>
        {children}
      </div>
    </main>
  )
}

/** Login: usuario y contraseña. */
export function Login({ motivo }) {
  const { ingresar } = useSesion()
  const [usuario, setUsuario] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento) {
    evento.preventDefault()
    setError('')
    setEnviando(true)
    try {
      await ingresar(usuario, password)
    } catch (err) {
      // 401: datos incorrectos. 429: demasiados intentos. El mensaje viene de la API.
      setError(err.message)
      setPassword('')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <MarcoAcceso titulo="Ingresar">
      <Aviso tipo="info">{motivo}</Aviso>
      <form className="formulario" onSubmit={enviar}>
        <Campo etiqueta="Usuario">
          <input
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            required
          />
        </Campo>
        <Campo etiqueta="Contraseña">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </Campo>
        <Aviso tipo="error">{error}</Aviso>
        <BotonCargando cargando={enviando} textoCargando="Ingresando…">
          Ingresar
        </BotonCargando>
      </form>
      <p className="acceso__pie">
        <Link to="/gestion/olvide">Olvidé mi contraseña</Link>
      </p>
    </MarcoAcceso>
  )
}

/** Pide el mail con el link para elegir una contraseña nueva. */
export function Olvide() {
  const [usuario, setUsuario] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento) {
    evento.preventDefault()
    setError('')
    setEnviando(true)
    try {
      const respuesta = await pedirAdmin('/api/admin-recuperar', {
        metodo: 'POST',
        cuerpo: { accion: 'solicitar', usuario },
      })
      setMensaje(respuesta.mensaje)
    } catch (err) {
      setError(err.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <MarcoAcceso titulo="Olvidé mi contraseña">
      {mensaje ? (
        <Aviso tipo="ok">{mensaje}</Aviso>
      ) : (
        <form className="formulario" onSubmit={enviar}>
          <p className="formulario__texto">
            Escribí tu usuario y te mandamos un link a la casilla de la marca para elegir una
            contraseña nueva.
          </p>
          <Campo etiqueta="Usuario">
            <input
              value={usuario}
              onChange={(e) => setUsuario(e.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              required
            />
          </Campo>
          <Aviso tipo="error">{error}</Aviso>
          <BotonCargando cargando={enviando} textoCargando="Enviando…">
            Mandarme el link
          </BotonCargando>
        </form>
      )}
      <p className="acceso__pie">
        <Link to="/gestion">Volver a ingresar</Link>
      </p>
    </MarcoAcceso>
  )
}

/** Lee el token del link del mail (va después de "#token="). */
function leerToken() {
  return new URLSearchParams(window.location.hash.slice(1)).get('token') ?? ''
}

/** Elige la contraseña nueva con el token del link del mail. */
export function Recuperar() {
  // SEGURIDAD: el token llega en el fragmento de la URL (#token=…), que el
  // navegador nunca manda al servidor; se lee acá y viaja solo en el cuerpo
  // del pedido. Se lee una vez, al abrir la pantalla.
  const [token] = useState(leerToken)
  const [nueva, setNueva] = useState('')
  const [repetida, setRepetida] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento) {
    evento.preventDefault()
    setError('')
    if (nueva !== repetida) return setError('Las contraseñas no coinciden.')
    setEnviando(true)
    try {
      const respuesta = await pedirAdmin('/api/admin-recuperar', {
        metodo: 'POST',
        cuerpo: { accion: 'restablecer', token, nueva },
      })
      setMensaje(respuesta.mensaje)
      // Se saca el token de la barra de direcciones: ya no sirve y no
      // conviene que quede en el historial.
      window.history.replaceState(null, '', window.location.pathname)
    } catch (err) {
      setError(err.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <MarcoAcceso titulo="Elegí una contraseña nueva">
      {mensaje ? (
        <>
          <Aviso tipo="ok">{mensaje}</Aviso>
          <p className="acceso__pie">
            <Link to="/gestion">Ingresar</Link>
          </p>
        </>
      ) : !token ? (
        <>
          <Aviso tipo="error">El link no es válido. Pedí uno nuevo.</Aviso>
          <p className="acceso__pie">
            <Link to="/gestion/olvide">Pedir otro link</Link>
          </p>
        </>
      ) : (
        <form className="formulario" onSubmit={enviar}>
          <Campo etiqueta="Contraseña nueva" ayuda="Mínimo 10 caracteres.">
            <input
              type="password"
              value={nueva}
              onChange={(e) => setNueva(e.target.value)}
              autoComplete="new-password"
              minLength={10}
              required
            />
          </Campo>
          <Campo etiqueta="Repetila">
            <input
              type="password"
              value={repetida}
              onChange={(e) => setRepetida(e.target.value)}
              autoComplete="new-password"
              required
            />
          </Campo>
          <Aviso tipo="error">{error}</Aviso>
          <BotonCargando cargando={enviando}>Guardar contraseña</BotonCargando>
        </form>
      )}
    </MarcoAcceso>
  )
}
