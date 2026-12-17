/*
 * gestion/componentes.jsx
 *
 * Piezas chicas que comparten las pantallas del panel.
 *
 *   <Encabezado titulo="Productos" accion={<Link…>} />  título de la pantalla
 *   <Aviso tipo="error">…</Aviso>                         mensajes (error, ok, info)
 *   <Campo etiqueta="Precio" ayuda="…">…input…</Campo>    un campo de formulario
 *   <BotonCargando cargando={guardando}>Guardar</BotonCargando>
 */
import { cloneElement, useId } from 'react'

/** Título de la pantalla, con una acción opcional a la derecha. */
export function Encabezado({ titulo, accion }) {
  return (
    <div className="panel-encabezado">
      <h1 className="panel-encabezado__titulo">{titulo}</h1>
      {accion}
    </div>
  )
}

/**
 * Mensaje para la dueña. Los errores usan role="alert" (los lectores de
 * pantalla los anuncian enseguida); el resto, role="status".
 */
export function Aviso({ tipo = 'info', children }) {
  if (!children) return null
  return (
    <p className={`aviso aviso--${tipo}`} role={tipo === 'error' ? 'alert' : 'status'}>
      {children}
    </p>
  )
}

/**
 * Un campo de formulario con su etiqueta y, opcionalmente, una ayuda debajo.
 * `children` es UN solo campo (input, select o textarea).
 *
 * Accesibilidad:
 *   - La etiqueta se asocia al campo con htmlFor/id: es su NOMBRE ("Precio").
 *   - La ayuda se asocia con aria-describedby: es su DESCRIPCIÓN. Así un
 *     lector de pantalla dice "Precio, campo de número… Mínimo 1." en vez de
 *     leer todo junto como si fuera el nombre.
 * useId() genera ids únicos aunque haya varios campos iguales en la página.
 */
export function Campo({ etiqueta, ayuda, children }) {
  const id = useId()
  const idAyuda = `${id}-ayuda`
  return (
    <div className="campo">
      <label htmlFor={id} className="campo__etiqueta">
        {etiqueta}
      </label>
      {/* cloneElement agrega id y aria-describedby al campo que vino en children. */}
      {cloneElement(children, { id, 'aria-describedby': ayuda ? idAyuda : undefined })}
      {ayuda && (
        <span id={idAyuda} className="campo__ayuda">
          {ayuda}
        </span>
      )}
    </div>
  )
}

/** Botón que se desactiva y cambia el texto mientras se guarda (evita mandar dos veces). */
export function BotonCargando({
  cargando,
  children,
  textoCargando = 'Guardando…',
  clase = 'principal',
  ...resto
}) {
  return (
    <button type="submit" className={`boton boton--${clase}`} disabled={cargando} {...resto}>
      {cargando ? textoCargando : children}
    </button>
  )
}
