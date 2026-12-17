/*
 * tienda/paginas/Inicio.jsx  →  ruta /
 *
 * Inicio de la tienda:
 *   1. Presentación de la marca: foto grande, lema y una línea de texto. Sin
 *      "hero" con botón gigante: un link de texto al catálogo.
 *   2. Destacados (los que eligió la dueña, en su orden).
 *   3. Colecciones, como un índice tipográfico (estilo catálogo en papel).
 *   4. Novedades (las piezas con la etiqueta "Nuevo").
 *   5. Cómo comprar, en tres pasos.
 *   6. Nosotras: foto de la marca en la feria y el comienzo de su texto.
 *   7. Cierre con una frase manuscrita.
 *
 * Datos: /api/productos?destacados=1, /api/productos y /api/colecciones.
 */
import { Link } from 'react-router-dom'
import { useDatos } from '../../compartido/useDatos.js'
import { IconoFlecha } from '../../compartido/componentes/Iconos.jsx'
import Separador from '../../compartido/componentes/Separador.jsx'
import Foto from '../componentes/Foto.jsx'
import GrillaProductos from '../componentes/GrillaProductos.jsx'
import { EsqueletoGrilla, MensajeError } from '../componentes/Estado.jsx'
import { useConfiguracion } from '../contexto/useTienda.js'
import { LEMA } from '../textos.js'

/** El primer párrafo de un texto (los párrafos se separan con una línea en blanco). */
function primerParrafo(texto) {
  return texto.split(/\n\s*\n/)[0].trim()
}

/** Máximo de novedades en el inicio. */
const MAXIMO_NOVEDADES = 4

export default function Inicio() {
  const { textos } = useConfiguracion()
  const destacados = useDatos('/api/productos?destacados=1')
  const todos = useDatos('/api/productos')
  const colecciones = useDatos('/api/colecciones')

  // Cuántas piezas tiene cada colección (para el índice y para esconder las vacías).
  const cantidadPorColeccion = new Map()
  for (const producto of todos.datos ?? []) {
    if (producto.coleccion) {
      const id = producto.coleccion.id
      cantidadPorColeccion.set(id, (cantidadPorColeccion.get(id) ?? 0) + 1)
    }
  }
  const coleccionesConPiezas = (colecciones.datos ?? []).filter((c) =>
    cantidadPorColeccion.has(c.id),
  )
  const novedades = (todos.datos ?? [])
    .filter((p) => p.etiquetas.includes('nuevo'))
    .slice(0, MAXIMO_NOVEDADES)
  const portada = destacados.datos?.[0]

  return (
    <>
      <title>Nacar Atelier · Accesorios con piedras naturales</title>

      <section className="portada contenedor" aria-labelledby="titulo-portada">
        <div className="portada__foto">
          <Foto
            foto={portada?.fotos[0]}
            alt={portada?.nombre ?? 'Pieza de Nacar Atelier'}
            prioridad
            tamano="grande"
          />
        </div>
        <div className="portada__texto">
          <h1 id="titulo-portada" className="portada__lema">
            {LEMA}
          </h1>
          <p className="portada__presentacion">{textos.presentacion}</p>
          <Link to="/catalogo" className="link-flecha">
            Ver el catálogo <IconoFlecha />
          </Link>
        </div>
      </section>

      <Separador />

      <section className="seccion contenedor" aria-labelledby="titulo-destacados">
        <h2 id="titulo-destacados" className="seccion__titulo">
          Destacados
        </h2>
        {destacados.cargando && <EsqueletoGrilla cantidad={4} />}
        {destacados.error && <MensajeError error={destacados.error} />}
        {destacados.datos && <GrillaProductos productos={destacados.datos} />}
      </section>

      {coleccionesConPiezas.length > 0 && (
        <>
          <Separador />
          <section className="seccion contenedor" aria-labelledby="titulo-colecciones">
            <h2 id="titulo-colecciones" className="seccion__titulo">
              Colecciones
            </h2>
            <ul className="indice">
              {coleccionesConPiezas.map((coleccion) => (
                <li key={coleccion.id}>
                  <Link to={`/catalogo?coleccion=${coleccion.slug}`} className="indice__link">
                    <span className="indice__nombre">{coleccion.nombre}</span>
                    <span className="indice__cantidad">
                      {cantidadPorColeccion.get(coleccion.id)}{' '}
                      {cantidadPorColeccion.get(coleccion.id) === 1 ? 'pieza' : 'piezas'}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {novedades.length > 0 && (
        <>
          <Separador />
          <section className="seccion contenedor" aria-labelledby="titulo-novedades">
            <h2 id="titulo-novedades" className="seccion__titulo">
              Novedades
            </h2>
            <GrillaProductos productos={novedades} />
          </section>
        </>
      )}

      <Separador />

      <section className="seccion contenedor" aria-labelledby="titulo-como-comprar">
        <h2 id="titulo-como-comprar" className="seccion__titulo">
          Cómo comprar
        </h2>
        <ol className="pasos-cortos">
          <li>
            <span className="pasos-cortos__titulo">Elegí</span>
            Sumá a tu lista las piezas que te gusten.
          </li>
          <li>
            <span className="pasos-cortos__titulo">Consultá</span>
            Un solo mensaje de WhatsApp con todas.
          </li>
          <li>
            <span className="pasos-cortos__titulo">Recibí</span>
            Coordinamos el pago y te la enviamos a todo el país.
          </li>
        </ol>
        <p className="seccion__mas">
          <Link to="/como-comprar" className="link-flecha">
            Pagos, envíos y cambios <IconoFlecha />
          </Link>
        </p>
      </section>

      <Separador />

      <section className="nosotras-adelanto contenedor" aria-labelledby="titulo-nosotras">
        <figure className="nosotras-adelanto__foto">
          <img
            src="/img/feria-1.jpeg"
            alt="Las chicas de Nacar Atelier con su puesto en la Feria Andina"
            width="1200"
            height="1600"
            loading="lazy"
            decoding="async"
          />
        </figure>
        <div className="nosotras-adelanto__texto">
          <h2 id="titulo-nosotras" className="seccion__titulo">
            Nosotras
          </h2>
          <p>{primerParrafo(textos.nosotras)}</p>
          <Link to="/nosotras" className="link-flecha">
            Conocenos <IconoFlecha />
          </Link>
        </div>
      </section>

      <p className="cierre manuscrita">Lo simple a veces es más</p>
    </>
  )
}
