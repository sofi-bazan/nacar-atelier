/*
 * gestion/paginas/Cuenta.jsx  →  /gestion/cuenta
 *
 * Cambio de contraseña (pide la actual). Al cambiarla se cierran las
 * sesiones abiertas en otros dispositivos; en este navegador sigue abierta.
 *
 * Datos: POST /api/admin-password.
 */
import { useState } from 'react'
import { pedirAdmin } from '../api.js'
import { useSesion } from '../sesion.js'
import { Aviso, BotonCargando, Campo, Encabezado } from '../componentes.jsx'

export default function Cuenta() {
  const { usuario } = useSesion()
  const [actual, setActual] = useState('')
  const [nueva, setNueva] = useState('')
  const [repetida, setRepetida] = useState('')
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' })
  const [guardando, setGuardando] = useState(false)

  async function guardar(evento) {
    evento.preventDefault()
    if (nueva !== repetida)
      return setMensaje({ tipo: 'error', texto: 'Las contraseñas nuevas no coinciden.' })
    setGuardando(true)
    setMensaje({ tipo: '', texto: '' })
    try {
      await pedirAdmin('/api/admin-password', { metodo: 'POST', cuerpo: { actual, nueva } })
      setActual('')
      setNueva('')
      setRepetida('')
      setMensaje({
        tipo: 'ok',
        texto:
          'Contraseña cambiada. Si tenías el panel abierto en otro dispositivo, ahí vas a tener que volver a ingresar.',
      })
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err.message })
    } finally {
      setGuardando(false)
    }
  }

  return (
    <>
      <title>Cuenta · Gestión</title>
      <Encabezado titulo="Cuenta" />
      <p className="panel-texto">
        Usuario: <strong>{usuario}</strong>
      </p>
      <form className="formulario" onSubmit={guardar}>
        <fieldset className="grupo">
          <legend className="grupo__titulo">Cambiar contraseña</legend>
          <Campo etiqueta="Contraseña actual">
            <input
              type="password"
              value={actual}
              onChange={(e) => setActual(e.target.value)}
              autoComplete="current-password"
              required
            />
          </Campo>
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
          <Campo etiqueta="Repetí la nueva">
            <input
              type="password"
              value={repetida}
              onChange={(e) => setRepetida(e.target.value)}
              autoComplete="new-password"
              required
            />
          </Campo>
        </fieldset>
        <Aviso tipo={mensaje.tipo || 'info'}>{mensaje.texto}</Aviso>
        <div className="formulario__acciones">
          <BotonCargando cargando={guardando}>Cambiar contraseña</BotonCargando>
        </div>
      </form>
    </>
  )
}
