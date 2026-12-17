/*
 * gestion/paginas/Destacados.jsx  →  /gestion/destacados
 *
 * Elegir qué productos aparecen en "Destacados" del inicio y en qué orden.
 * Se arma la lista en pantalla (subir, bajar, quitar, sumar) y se guarda de
 * una vez: PUT /api/admin-productos { destacados: [ids en orden] }.
 */
import { useState } from 'react'
import { IconoBajar, IconoCerrar, IconoSubir } from '../../compartido/componentes/Iconos.jsx'
import { pedirAdmin } from '../api.js'
import { useCarga } from '../useCarga.js'
import { Aviso, Encabezado } from '../componentes.jsx'
import Cargando from '../../compartido/componentes/Cargando.jsx'

/** Mueve un elemento de un array de la posición `desde` a la `hacia`. */
function mover(lista, desde, hacia) {
  const copia = [...lista]
  const [elemento] = copia.splice(desde, 1)
  copia.splice(hacia, 0, elemento)
  return copia
}

export default function Destacados() {
  const { datos, error, cargando } = useCarga('/api/admin-productos')
  // null mientras la dueña no tocó nada: se usa el orden guardado.
  const [orden, setOrden] = useState(null)
  const [paraSumar, setParaSumar] = useState('')
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' })
  const [guardando, setGuardando] = useState(false)

  const productos = datos?.productos ?? []
  const porId = new Map(productos.map((p) => [p.id, p]))
  const guardados = productos
    .filter((p) => p.destacado)
    .sort((a, b) => (a.ordenDestacado ?? 999) - (b.ordenDestacado ?? 999))
    .map((p) => p.id)
  const ids = orden ?? guardados
  const disponibles = productos.filter((p) => !ids.includes(p.id) && p.estado === 'publicado')

  function cambiar(nuevo) {
    setOrden(nuevo)
    setMensaje({ tipo: '', texto: '' })
  }

  async function guardar() {
    setGuardando(true)
    try {
      await pedirAdmin('/api/admin-productos', { metodo: 'PUT', cuerpo: { destacados: ids } })
      setMensaje({ tipo: 'ok', texto: 'Listo: así se van a ver en el inicio.' })
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err.message })
    } finally {
      setGuardando(false)
    }
  }

  return (
    <>
      <title>Destacados · Gestión</title>
      <Encabezado titulo="Destacados" />
      <p className="panel-texto">
        Las piezas que aparecen en el inicio, en este orden. Conviene que sean entre 3 y 8.
      </p>
      <Aviso tipo="error">{error?.message}</Aviso>
      {cargando && <Cargando texto="Cargando destacados…" />}

      <ol className="orden">
        {ids.map((id, indice) => {
          const p = porId.get(id)
          if (!p) return null
          return (
            <li key={id} className="orden__fila">
              <span className="orden__numero">{indice + 1}</span>
              <span className="orden__nombre">
                {p.nombre}
                {p.estado === 'borrador' && (
                  <span className="insignia insignia--borrador">Borrador: no se ve</span>
                )}
              </span>
              <span className="orden__botones">
                <button
                  type="button"
                  className="boton-icono"
                  onClick={() => cambiar(mover(ids, indice, indice - 1))}
                  disabled={indice === 0}
                  aria-label={`Subir ${p.nombre}`}
                >
                  <IconoSubir />
                </button>
                <button
                  type="button"
                  className="boton-icono"
                  onClick={() => cambiar(mover(ids, indice, indice + 1))}
                  disabled={indice === ids.length - 1}
                  aria-label={`Bajar ${p.nombre}`}
                >
                  <IconoBajar />
                </button>
                <button
                  type="button"
                  className="boton-icono"
                  onClick={() => cambiar(ids.filter((x) => x !== id))}
                  aria-label={`Quitar ${p.nombre} de destacados`}
                >
                  <IconoCerrar />
                </button>
              </span>
            </li>
          )
        })}
        {!cargando && ids.length === 0 && (
          <li className="panel-texto">Todavía no hay destacados.</li>
        )}
      </ol>

      <div className="sumar">
        <label className="campo">
          <span className="campo__etiqueta">Sumar una pieza</span>
          <select value={paraSumar} onChange={(e) => setParaSumar(e.target.value)}>
            <option value="">Elegí una pieza publicada…</option>
            {disponibles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="boton boton--secundario"
          disabled={!paraSumar}
          onClick={() => {
            cambiar([...ids, paraSumar])
            setParaSumar('')
          }}
        >
          Sumar
        </button>
      </div>

      <Aviso tipo={mensaje.tipo || 'info'}>{mensaje.texto}</Aviso>
      <div className="formulario__acciones">
        <button
          type="button"
          className="boton boton--principal"
          onClick={guardar}
          disabled={guardando || !orden}
        >
          {guardando ? 'Guardando…' : 'Guardar el orden'}
        </button>
      </div>
    </>
  )
}
