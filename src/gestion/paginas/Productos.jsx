/*
 * gestion/paginas/Productos.jsx  →  /gestion
 *
 * Pantalla principal del panel: la lista de productos.
 *   - Arriba, el aviso de productos agotados o con stock bajo (tocándolo,
 *     filtra la lista).
 *   - Buscador y filtro por estado (publicados / borradores).
 *   - En cada producto: foto, nombre, estado, precio y botones − y + de stock.
 *   - Se pueden elegir varios para ponerles (o quitarles) un descuento.
 *
 * Datos: GET /api/admin-productos. Cambios: admin-stock y admin-descuentos.
 */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { formatearPrecio } from '../../compartido/formato.js'
import { IconoMas, IconoMenos } from '../../compartido/componentes/Iconos.jsx'
import { pedirAdmin } from '../api.js'
import { urlFoto } from '../../compartido/cloudinary.js'
import { useCarga } from '../useCarga.js'
import { Aviso, Encabezado } from '../componentes.jsx'
import Cargando from '../../compartido/componentes/Cargando.jsx'

const FILTROS_ESTADO = [
  ['', 'Todos'],
  ['publicado', 'Publicados'],
  ['borrador', 'Borradores'],
  ['alerta', 'Stock bajo o agotados'],
]

/** Quita tildes y pasa a minúsculas, para buscar "agata" y encontrar "ágata". */
function normalizar(texto) {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/** Botones − y + de una fila. */
function Stock({ producto, onCambio }) {
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')

  async function tocar(cambio) {
    setOcupado(true)
    setError('')
    try {
      const resultado = await pedirAdmin('/api/admin-stock', {
        metodo: 'POST',
        cuerpo: { id: producto.id, cambio },
      })
      onCambio(resultado)
    } catch (err) {
      setError(err.message)
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div className="stock">
      {/* aria-busy: mientras se guarda, el contador se ve atenuado (ver gestion.css). */}
      <div
        className="cantidad"
        role="group"
        aria-label={`Stock de ${producto.nombre}`}
        aria-busy={ocupado}
      >
        <button
          type="button"
          className="cantidad__boton"
          onClick={() => tocar(-1)}
          // Mientras se guarda un toque, se espera: así nunca se mandan dos a la vez.
          disabled={ocupado || producto.stock === 0}
          aria-label="Restar uno"
        >
          <IconoMenos />
        </button>
        <span className="cantidad__numero" aria-live="polite">
          {producto.stock}
        </span>
        <button
          type="button"
          className="cantidad__boton"
          onClick={() => tocar(1)}
          disabled={ocupado}
          aria-label="Sumar uno"
        >
          <IconoMas />
        </button>
      </div>
      {error && (
        <span className="stock__error" role="alert">
          {error}
        </span>
      )}
    </div>
  )
}

/** Barra para aplicar o quitar un descuento a los productos elegidos. */
function BarraDescuento({ elegidos, onListo, onCancelar }) {
  const [porcentaje, setPorcentaje] = useState(15)
  const [hasta, setHasta] = useState('')
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)

  async function aplicar(descuento) {
    setError('')
    setOcupado(true)
    try {
      const { actualizados } = await pedirAdmin('/api/admin-descuentos', {
        metodo: 'POST',
        cuerpo: { ids: [...elegidos], descuento },
      })
      onListo(
        descuento
          ? `Listo: ${descuento.porcentaje} % de descuento en ${actualizados} producto${actualizados === 1 ? '' : 's'}.`
          : `Listo: se quitó el descuento de ${actualizados} producto${actualizados === 1 ? '' : 's'}.`,
      )
    } catch (err) {
      setError(err.message)
    } finally {
      setOcupado(false)
    }
  }

  return (
    <section className="barra-descuento" aria-label="Descuento para los productos elegidos">
      <p className="barra-descuento__titulo">
        {elegidos.size} producto{elegidos.size === 1 ? '' : 's'} elegido
        {elegidos.size === 1 ? '' : 's'}
      </p>
      <div className="barra-descuento__campos">
        <label className="campo campo--chico">
          <span className="campo__etiqueta">Descuento (%)</span>
          <input
            type="number"
            min="1"
            max="90"
            value={porcentaje}
            onChange={(e) => setPorcentaje(Number(e.target.value))}
          />
        </label>
        <label className="campo campo--chico">
          <span className="campo__etiqueta">Hasta (opcional)</span>
          <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
        </label>
      </div>
      <Aviso tipo="error">{error}</Aviso>
      <div className="barra-descuento__acciones">
        <button
          type="button"
          className="boton boton--principal"
          disabled={ocupado}
          onClick={() => aplicar({ porcentaje, hasta: hasta || null })}
        >
          Aplicar descuento
        </button>
        <button
          type="button"
          className="boton boton--secundario"
          disabled={ocupado}
          onClick={() => aplicar(null)}
        >
          Quitar descuento
        </button>
        <button type="button" className="link-boton" onClick={onCancelar}>
          Cancelar
        </button>
      </div>
    </section>
  )
}

export default function Productos() {
  const { datos, error, cargando, recargar, setDatos } = useCarga('/api/admin-productos')
  const [busqueda, setBusqueda] = useState('')
  const [filtro, setFiltro] = useState('')
  const [elegidos, setElegidos] = useState(() => new Set())
  const [mensaje, setMensaje] = useState('')

  /** Actualiza el stock de un producto en pantalla con la respuesta de admin-stock. */
  function alCambiarStock({ id, stock, disponibilidad, alerta }) {
    setDatos((actual) => ({
      ...actual,
      productos: actual.productos.map((p) =>
        p.id === id ? { ...p, stock, disponibilidad, alerta } : p,
      ),
    }))
  }

  /** Marca o desmarca un producto para el descuento. */
  function alternar(id) {
    setElegidos((actual) => {
      const nuevo = new Set(actual)
      if (nuevo.has(id)) nuevo.delete(id)
      else nuevo.add(id)
      return nuevo
    })
  }

  const productos = (datos?.productos ?? []).filter((p) => {
    if (filtro === 'alerta' ? !p.alerta : filtro && p.estado !== filtro) return false
    return !busqueda || normalizar(p.nombre).includes(normalizar(busqueda))
  })
  const resumen = datos?.resumen

  return (
    <>
      <title>Productos · Gestión</title>
      <Encabezado
        titulo="Productos"
        accion={
          <Link to="/gestion/productos/nuevo" className="boton boton--principal">
            Nuevo producto
          </Link>
        }
      />

      {resumen && (resumen.agotados > 0 || resumen.stockBajo > 0) && (
        <button type="button" className="alerta-stock" onClick={() => setFiltro('alerta')}>
          {resumen.agotados > 0 &&
            `${resumen.agotados} agotado${resumen.agotados === 1 ? '' : 's'}`}
          {resumen.agotados > 0 && resumen.stockBajo > 0 && ' · '}
          {resumen.stockBajo > 0 && `${resumen.stockBajo} con stock bajo`}
          <span className="alerta-stock__ver">Ver</span>
        </button>
      )}

      <div className="filtros-panel">
        <label className="campo">
          <span className="solo-lector">Buscar productos</span>
          <input
            type="search"
            placeholder="Buscar por nombre…"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </label>
        <div className="pestanas" role="group" aria-label="Filtrar por estado">
          {FILTROS_ESTADO.map(([valor, nombre]) => (
            <button
              key={valor}
              type="button"
              className="pestanas__boton"
              aria-pressed={filtro === valor}
              onClick={() => setFiltro(valor)}
            >
              {nombre}
            </button>
          ))}
        </div>
      </div>

      <Aviso tipo="ok">{mensaje}</Aviso>
      {cargando && <Cargando texto="Cargando productos…" />}
      <Aviso tipo="error">{error?.message}</Aviso>

      {elegidos.size > 0 && (
        <BarraDescuento
          elegidos={elegidos}
          onCancelar={() => setElegidos(new Set())}
          onListo={(texto) => {
            setMensaje(texto)
            setElegidos(new Set())
            recargar()
          }}
        />
      )}

      {datos && (
        <>
          <p className="etiqueta panel-cuenta">
            {productos.length} de {datos.productos.length} productos
          </p>
          <ul className="filas">
            {productos.map((p) => (
              <li key={p.id} className={`fila${p.estado === 'borrador' ? ' fila--borrador' : ''}`}>
                <input
                  type="checkbox"
                  className="fila__elegir"
                  checked={elegidos.has(p.id)}
                  onChange={() => alternar(p.id)}
                  aria-label={`Elegir ${p.nombre} para un descuento`}
                />
                <div className="fila__foto">
                  {p.fotos[0] ? (
                    <img src={urlFoto(p.fotos[0].url, 120)} alt="" loading="lazy" />
                  ) : (
                    <span aria-hidden="true" />
                  )}
                </div>
                <div className="fila__datos">
                  <Link to={`/gestion/productos/${p.id}`} className="fila__nombre">
                    {p.nombre}
                  </Link>
                  <p className="fila__detalle">
                    <span className={`insignia insignia--${p.estado}`}>
                      {p.estado === 'publicado' ? 'Publicado' : 'Borrador'}
                    </span>
                    {p.destacado && <span className="insignia">Destacado</span>}
                    {p.alerta && (
                      <span className={`insignia insignia--${p.alerta}`}>
                        {p.alerta === 'agotado' ? 'Agotado' : 'Stock bajo'}
                      </span>
                    )}
                    {p.modoDisponibilidad === 'consultar' && (
                      <span className="insignia">Consultar</span>
                    )}
                  </p>
                  <p className="fila__precio">
                    {p.descuento?.vigente ? (
                      <>
                        <del>{formatearPrecio(p.precio)}</del> {formatearPrecio(p.precioFinal)}{' '}
                        <span className="insignia insignia--oferta">
                          -{p.descuento.porcentaje} %
                        </span>
                      </>
                    ) : (
                      formatearPrecio(p.precio)
                    )}
                  </p>
                </div>
                <Stock producto={p} onCambio={alCambiarStock} />
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
