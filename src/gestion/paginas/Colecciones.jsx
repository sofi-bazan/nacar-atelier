/*
 * gestion/paginas/Colecciones.jsx  →  /gestion/colecciones
 *
 * Colecciones: crear, cambiar nombre y descripción, ordenar y eliminar.
 * Al eliminar una, sus productos quedan sin colección (no se borran).
 *
 * Datos: /api/admin-colecciones.
 */
import { useState } from 'react'
import { IconoBajar, IconoSubir } from '../../compartido/componentes/Iconos.jsx'
import { pedirAdmin } from '../api.js'
import { useCarga } from '../useCarga.js'
import { Aviso, BotonCargando, Campo, Encabezado } from '../componentes.jsx'
import Cargando from '../../compartido/componentes/Cargando.jsx'

/** Una colección, con su formulario para editarla y el botón de eliminar. */
function FilaColeccion({ coleccion, indice, total, onMover, onCambio, onMensaje }) {
  const [abierta, setAbierta] = useState(false)
  const [nombre, setNombre] = useState(coleccion.nombre)
  const [descripcion, setDescripcion] = useState(coleccion.descripcion)
  const [confirmar, setConfirmar] = useState(false)
  const [guardando, setGuardando] = useState(false)

  async function guardar(evento) {
    evento.preventDefault()
    setGuardando(true)
    try {
      await pedirAdmin(`/api/admin-colecciones?id=${coleccion.id}`, {
        metodo: 'PATCH',
        cuerpo: { nombre, descripcion },
      })
      setAbierta(false)
      onMensaje('ok', 'Colección guardada.')
      onCambio()
    } catch (err) {
      onMensaje('error', err.message)
    } finally {
      setGuardando(false)
    }
  }

  async function eliminar() {
    try {
      const { productosSinColeccion } = await pedirAdmin(
        `/api/admin-colecciones?id=${coleccion.id}`,
        {
          metodo: 'DELETE',
        },
      )
      onMensaje(
        'ok',
        productosSinColeccion
          ? `Colección eliminada. ${productosSinColeccion} producto${productosSinColeccion === 1 ? '' : 's'} quedaron sin colección.`
          : 'Colección eliminada.',
      )
      onCambio()
    } catch (err) {
      onMensaje('error', err.message)
    }
  }

  return (
    <li className="orden__fila orden__fila--abrible">
      <span className="orden__numero">{indice + 1}</span>
      <span className="orden__nombre">
        {coleccion.nombre}
        <span className="orden__detalle">
          {coleccion.cantidadProductos} producto{coleccion.cantidadProductos === 1 ? '' : 's'}
        </span>
      </span>
      <span className="orden__botones">
        <button
          type="button"
          className="boton-icono"
          onClick={() => onMover(-1)}
          disabled={indice === 0}
          aria-label={`Subir ${coleccion.nombre}`}
        >
          <IconoSubir />
        </button>
        <button
          type="button"
          className="boton-icono"
          onClick={() => onMover(1)}
          disabled={indice === total - 1}
          aria-label={`Bajar ${coleccion.nombre}`}
        >
          <IconoBajar />
        </button>
        <button
          type="button"
          className="link-boton"
          onClick={() => setAbierta(!abierta)}
          aria-expanded={abierta}
        >
          {abierta ? 'Cerrar' : 'Editar'}
        </button>
      </span>
      {abierta && (
        <div className="orden__edicion">
          <form className="formulario" onSubmit={guardar}>
            <Campo etiqueta="Nombre" ayuda="Cambiar el nombre no cambia el link de la colección.">
              <input
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                maxLength={60}
                required
              />
            </Campo>
            <Campo etiqueta="Descripción (opcional)">
              <textarea
                rows={2}
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                maxLength={300}
              />
            </Campo>
            <div className="formulario__acciones">
              <BotonCargando cargando={guardando}>Guardar</BotonCargando>
              {confirmar ? (
                <>
                  <button type="button" className="boton boton--peligro" onClick={eliminar}>
                    Sí, eliminar
                  </button>
                  <button type="button" className="link-boton" onClick={() => setConfirmar(false)}>
                    Cancelar
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="link-boton link-boton--peligro"
                  onClick={() => setConfirmar(true)}
                >
                  Eliminar colección
                </button>
              )}
            </div>
            {confirmar && coleccion.cantidadProductos > 0 && (
              <Aviso>
                Sus {coleccion.cantidadProductos} productos no se borran: siguen a la venta, sin
                colección.
              </Aviso>
            )}
          </form>
        </div>
      )}
    </li>
  )
}

export default function Colecciones() {
  const { datos, error, cargando, recargar, setDatos } = useCarga('/api/admin-colecciones')
  const [nueva, setNueva] = useState('')
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' })
  const [creando, setCreando] = useState(false)

  const avisar = (tipo, texto) => setMensaje({ tipo, texto })

  /** Mueve una colección y guarda el orden completo. */
  async function mover(indice, direccion) {
    const lista = [...datos]
    const [elemento] = lista.splice(indice, 1)
    lista.splice(indice + direccion, 0, elemento)
    setDatos(lista)
    try {
      const guardada = await pedirAdmin('/api/admin-colecciones', {
        metodo: 'PUT',
        cuerpo: { orden: lista.map((c) => c.id) },
      })
      setDatos(guardada)
    } catch (err) {
      avisar('error', err.message)
      recargar()
    }
  }

  async function crear(evento) {
    evento.preventDefault()
    setCreando(true)
    try {
      await pedirAdmin('/api/admin-colecciones', { metodo: 'POST', cuerpo: { nombre: nueva } })
      setNueva('')
      avisar('ok', 'Colección creada.')
      recargar()
    } catch (err) {
      avisar('error', err.message)
    } finally {
      setCreando(false)
    }
  }

  return (
    <>
      <title>Colecciones · Gestión</title>
      <Encabezado titulo="Colecciones" />
      <p className="panel-texto">
        Se muestran en el inicio y en los filtros del catálogo, en este orden (las que no tienen
        productos publicados no aparecen en la tienda).
      </p>
      <Aviso tipo="error">{error?.message}</Aviso>
      <Aviso tipo={mensaje.tipo || 'info'}>{mensaje.texto}</Aviso>
      {cargando && <Cargando texto="Cargando colecciones…" />}

      <ol className="orden">
        {(datos ?? []).map((coleccion, indice) => (
          <FilaColeccion
            key={coleccion.id}
            coleccion={coleccion}
            indice={indice}
            total={datos.length}
            onMover={(direccion) => mover(indice, direccion)}
            onCambio={recargar}
            onMensaje={avisar}
          />
        ))}
      </ol>

      <form className="sumar" onSubmit={crear}>
        <Campo etiqueta="Nueva colección">
          <input
            value={nueva}
            onChange={(e) => setNueva(e.target.value)}
            placeholder="Por ejemplo: Verano Dorado"
            maxLength={60}
            required
          />
        </Campo>
        <BotonCargando cargando={creando} clase="secundario" textoCargando="Creando…">
          Crear
        </BotonCargando>
      </form>
    </>
  )
}
