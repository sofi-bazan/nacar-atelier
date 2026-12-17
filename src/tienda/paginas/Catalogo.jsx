/*
 * tienda/paginas/Catalogo.jsx  →  ruta /catalogo
 *
 * Catálogo con filtros por categoría, material y colección, búsqueda y orden.
 *
 * Los filtros viven en la URL (/catalogo?categoria=aros&orden=precio-asc):
 * así un link filtrado se puede compartir, y el botón "atrás" del celular
 * vuelve al filtro anterior.
 *
 * Datos:
 *   - /api/productos (todos): para armar las opciones de los filtros. Se
 *     esconden las categorías, materiales y colecciones sin piezas.
 *   - /api/productos?<filtros>: la lista filtrada (la API filtra, busca y
 *     ordena; los agotados van al final).
 */
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useDatos } from '../../compartido/useDatos.js'
import GrillaProductos from '../componentes/GrillaProductos.jsx'
import { EsqueletoGrilla, MensajeError } from '../componentes/Estado.jsx'
import { CATEGORIAS, ORDENES } from '../textos.js'

/** Parámetros de la URL que entiende el catálogo (y que se mandan a la API). */
const FILTROS = ['categoria', 'material', 'coleccion', 'q', 'orden']

/** Opciones únicas (por id) de material o colección, a partir de los productos, en orden alfabético. */
function opcionesDe(productos, campo) {
  const porId = new Map()
  for (const p of productos) if (p[campo]) porId.set(p[campo].id, p[campo])
  return [...porId.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
}

export default function Catalogo() {
  const [parametros, setParametros] = useSearchParams()
  // Solo los filtros conocidos y con valor (un ?utm_source=... de Instagram se ignora).
  const filtros = new URLSearchParams()
  for (const clave of FILTROS) {
    const valor = parametros.get(clave)
    if (valor) filtros.set(clave, valor)
  }
  const hayFiltros = filtros.toString() !== ''

  const todos = useDatos('/api/productos')
  const filtrados = useDatos(hayFiltros ? `/api/productos?${filtros}` : null)
  const resultado = hayFiltros ? filtrados : todos

  // El texto de la búsqueda se escribe en un estado propio y se aplica al
  // enviar el formulario (no en cada letra: evita un pedido por tecla).
  const [busqueda, setBusqueda] = useState(parametros.get('q') ?? '')

  /** Cambia (o borra, con '') un filtro en la URL. */
  function cambiarFiltro(clave, valor) {
    const nuevos = new URLSearchParams(filtros)
    if (valor) nuevos.set(clave, valor)
    else nuevos.delete(clave)
    setParametros(nuevos)
  }

  function buscar(evento) {
    evento.preventDefault()
    cambiarFiltro('q', busqueda.trim())
  }

  function limpiar() {
    setBusqueda('')
    setParametros(new URLSearchParams())
  }

  const productos = todos.datos ?? []
  const categorias = CATEGORIAS.filter((c) => productos.some((p) => p.categoria === c.valor))
  const materiales = opcionesDe(productos, 'material')
  const colecciones = opcionesDe(productos, 'coleccion')
  const categoriaActual = filtros.get('categoria') ?? ''

  return (
    <div className="contenedor catalogo">
      <title>Catálogo · Nacar Atelier</title>
      <h1 className="pagina__titulo">Catálogo</h1>

      {/* Categorías como texto subrayado, al estilo del catálogo en papel. */}
      <nav aria-label="Categorías">
        <ul className="categorias">
          <li>
            <button
              type="button"
              className="categorias__boton"
              aria-pressed={categoriaActual === ''}
              onClick={() => cambiarFiltro('categoria', '')}
            >
              Todo
            </button>
          </li>
          {categorias.map((c) => (
            <li key={c.valor}>
              <button
                type="button"
                className="categorias__boton"
                aria-pressed={categoriaActual === c.valor}
                onClick={() => cambiarFiltro('categoria', c.valor)}
              >
                {c.nombre}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <form className="buscador" role="search" onSubmit={buscar}>
        <label htmlFor="busqueda" className="solo-lector">
          Buscar piezas
        </label>
        <input
          id="busqueda"
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar piezas…"
          maxLength={60}
          enterKeyHint="search"
        />
        <button type="submit" className="boton boton--secundario">
          Buscar
        </button>
      </form>

      <div className="filtros">
        <label className="filtros__campo">
          <span className="etiqueta">Material</span>
          <select
            value={filtros.get('material') ?? ''}
            onChange={(e) => cambiarFiltro('material', e.target.value)}
          >
            <option value="">Todos</option>
            {materiales.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="filtros__campo">
          <span className="etiqueta">Colección</span>
          <select
            value={filtros.get('coleccion') ?? ''}
            onChange={(e) => cambiarFiltro('coleccion', e.target.value)}
          >
            <option value="">Todas</option>
            {colecciones.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="filtros__campo">
          <span className="etiqueta">Ordenar</span>
          <select
            value={filtros.get('orden') ?? ''}
            onChange={(e) => cambiarFiltro('orden', e.target.value)}
          >
            {ORDENES.map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.nombre}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="catalogo__resumen" aria-live="polite">
        {resultado.datos && (
          <p className="etiqueta">
            {resultado.datos.length} {resultado.datos.length === 1 ? 'pieza' : 'piezas'}
          </p>
        )}
        {hayFiltros && (
          <button type="button" className="link-boton" onClick={limpiar}>
            Ver todo
          </button>
        )}
      </div>

      {resultado.cargando && <EsqueletoGrilla cantidad={6} texto="Buscando piezas…" />}
      {resultado.error && <MensajeError error={resultado.error} />}
      {resultado.datos && (
        <GrillaProductos
          productos={resultado.datos}
          vacio="No encontramos piezas con esos filtros. Probá con otra búsqueda o mirá todo el catálogo."
        />
      )}

      <p className="catalogo__ayuda">
        ¿Buscás algo que no está? <Link to="/como-comprar">Escribinos</Link> y lo vemos juntas.
      </p>
    </div>
  )
}
