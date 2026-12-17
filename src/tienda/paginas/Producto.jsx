/*
 * tienda/paginas/Producto.jsx  →  ruta /producto/:slug
 *
 * Ficha de producto con la estructura de marca (especificación):
 * categoría en mayúsculas, nombre, frase, precio, disponibilidad, fotos,
 * descripción y la ficha de su material. Botones "Sumar a mi lista" y
 * "Consultar por WhatsApp".
 *
 *   - Agotado: no se puede sumar a la lista; el botón de WhatsApp pregunta
 *     si vuelve.
 *   - Modo "Consultar disponibilidad": no se muestra el estado y el botón
 *     dice "Consultar disponibilidad".
 *
 * Datos: /api/producto?slug=...
 */
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useDatos } from '../../compartido/useDatos.js'
import Separador from '../../compartido/componentes/Separador.jsx'
import { IconoGota } from '../../compartido/componentes/Iconos.jsx'
import Foto from '../componentes/Foto.jsx'
import Etiquetas from '../componentes/Etiquetas.jsx'
import Precio from '../componentes/Precio.jsx'
import FichaMaterial from '../componentes/FichaMaterial.jsx'
import Parrafos from '../componentes/Parrafos.jsx'
import { Cargando, MensajeError } from '../componentes/Estado.jsx'
import GrillaProductos from '../componentes/GrillaProductos.jsx'
import { useConfiguracion, useLista } from '../contexto/useTienda.js'
import { linkWhatsapp, mensajeProducto } from '../whatsapp.js'
import { FRASE_CIERRE, TEXTO_DISPONIBILIDAD, nombreCategoria } from '../textos.js'
import NoEncontrada from './NoEncontrada.jsx'

/** Galería: foto grande y miniaturas para cambiarla. */
function Galeria({ producto }) {
  const [actual, setActual] = useState(0)
  const fotos = producto.fotos
  return (
    <div className="galeria">
      <Foto foto={fotos[actual]} alt={producto.nombre} prioridad tamano="grande" />
      {fotos.length > 1 && (
        <ul className="galeria__miniaturas" aria-label="Fotos">
          {fotos.map((foto, indice) => (
            <li key={foto.url}>
              <button
                type="button"
                className="galeria__miniatura"
                aria-label={`Ver foto ${indice + 1} de ${fotos.length}`}
                aria-current={indice === actual}
                onClick={() => setActual(indice)}
              >
                <Foto foto={foto} alt="" tamano="miniatura" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Máximo de piezas en "También te puede gustar". */
const MAXIMO_RELACIONADOS = 4

/**
 * "También te puede gustar": otras piezas de la misma categoría, disponibles
 * primero (la API ya pone las agotadas al final). Si no hay otras, no se muestra.
 */
function Relacionados({ producto }) {
  const { datos } = useDatos(`/api/productos?categoria=${producto.categoria}`)
  const otros = (datos ?? []).filter((p) => p.id !== producto.id).slice(0, MAXIMO_RELACIONADOS)
  if (otros.length === 0) return null
  return (
    <section className="relacionados" aria-labelledby="titulo-relacionados">
      <h2 id="titulo-relacionados" className="seccion__titulo">
        También te puede gustar
      </h2>
      <GrillaProductos productos={otros} />
    </section>
  )
}

/** Botones de la ficha: sumar a la lista y consultar por WhatsApp. */
function Acciones({ producto }) {
  const { whatsapp } = useConfiguracion()
  const { items, agregar } = useLista()
  const [aviso, setAviso] = useState('')

  const agotado = producto.disponibilidad === 'agotado'
  const enLista = items.find((i) => i.id === producto.id)
  const mensaje = agotado
    ? `¡Hola, Nacar Atelier! Quería saber si va a volver: ${producto.nombre}`
    : mensajeProducto(producto)
  const enlace = linkWhatsapp(whatsapp, mensaje)

  function sumar() {
    agregar(producto)
    setAviso('La sumamos a tu lista.')
  }

  return (
    <div className="acciones">
      {agotado ? (
        <button type="button" className="boton boton--secundario" disabled>
          Agotado
        </button>
      ) : (
        <button type="button" className="boton boton--secundario" onClick={sumar}>
          {enLista ? `Sumar otra (${enLista.cantidad} en tu lista)` : 'Sumar a mi lista'}
        </button>
      )}
      {enlace && (
        <a href={enlace} target="_blank" rel="noreferrer" className="boton boton--principal">
          {agotado
            ? 'Consultar si vuelve'
            : producto.disponibilidad === 'consultar'
              ? 'Consultar disponibilidad'
              : 'Consultar por WhatsApp'}
        </a>
      )}
      {/* aria-live: los lectores de pantalla anuncian el aviso cuando aparece. */}
      <p className="acciones__aviso" aria-live="polite">
        {aviso && (
          <>
            {aviso} <Link to="/lista">Ver mi lista</Link>
          </>
        )}
      </p>
    </div>
  )
}

export default function Producto() {
  const { slug } = useParams()
  const {
    datos: producto,
    error,
    cargando,
  } = useDatos(`/api/producto?slug=${encodeURIComponent(slug)}`)

  if (cargando) return <Cargando texto="Cargando la pieza…" pantallaCompleta />
  // Un slug inexistente (o un borrador) responde 404; uno mal formado, 400.
  if (error?.estado === 404 || error?.estado === 400) return <NoEncontrada />
  if (error) {
    return (
      <div className="contenedor">
        <MensajeError error={error} />
      </div>
    )
  }
  if (!producto) return null

  const textoDisponibilidad = TEXTO_DISPONIBILIDAD[producto.disponibilidad]
  return (
    <article
      className={`contenedor producto${producto.disponibilidad === 'agotado' ? ' producto--agotado' : ''}`}
    >
      <title>{`${producto.nombre} · Nacar Atelier`}</title>
      {(producto.frase || producto.descripcion) && (
        <meta name="description" content={producto.frase || producto.descripcion} />
      )}

      <nav className="migas" aria-label="Estás en">
        <Link to="/catalogo">Catálogo</Link>
        <span aria-hidden="true"> · </span>
        <Link to={`/catalogo?categoria=${producto.categoria}`}>
          {nombreCategoria(producto.categoria)}
        </Link>
      </nav>

      <div className="producto__columnas">
        <div className="producto__fotos">
          <Galeria producto={producto} />
          <Etiquetas producto={producto} />
        </div>

        <div className="producto__info">
          <p className="etiqueta producto__categoria">
            {nombreCategoria(producto.categoria)}
            {producto.coleccion && (
              <>
                {' · '}
                <Link to={`/catalogo?coleccion=${producto.coleccion.slug}`}>
                  {producto.coleccion.nombre}
                </Link>
              </>
            )}
          </p>
          <h1 className="producto__nombre">{producto.nombre}</h1>
          {producto.frase && <p className="producto__frase">{producto.frase}</p>}
          <Precio producto={producto} grande />
          {textoDisponibilidad && (
            <p className={`disponibilidad disponibilidad--${producto.disponibilidad}`}>
              {textoDisponibilidad}
            </p>
          )}

          <Acciones producto={producto} />

          {producto.waterproof && (
            <p className="producto__waterproof">
              <IconoGota /> Waterproof: resiste el agua.
            </p>
          )}

          {producto.descripcion && (
            <Parrafos texto={producto.descripcion} className="producto__descripcion" />
          )}

          {producto.material && (
            <>
              <h2 className="producto__subtitulo">El material</h2>
              <FichaMaterial material={producto.material} />
              <Link to="/cuida-tu-joya" className="producto__cuidados">
                Cómo cuidar tu joya
              </Link>
            </>
          )}
        </div>
      </div>

      <Separador />
      <p className="cierre manuscrita">{FRASE_CIERRE}</p>

      <Separador />
      <Relacionados producto={producto} />
    </article>
  )
}
