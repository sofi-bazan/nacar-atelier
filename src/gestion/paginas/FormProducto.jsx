/*
 * gestion/paginas/FormProducto.jsx
 *   /gestion/productos/nuevo   crear
 *   /gestion/productos/:id     editar
 *
 * Formulario de un producto: datos, precio, stock, disponibilidad, waterproof
 * y destacado. Al editar, además:
 *   - Publicar / Pasar a borrador.
 *   - Eliminar, con confirmación (la especificación pide sugerir el borrador
 *     como alternativa, porque eliminar borra también las fotos).
 *   - Fotos: se muestran las actuales. La subida llega con Cloudinary (etapa 6).
 *
 * Datos: admin-productos, admin-materiales y admin-colecciones.
 */
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { formatearPrecio } from '../../compartido/formato.js'
import { pedirAdmin } from '../api.js'
import { useCarga } from '../useCarga.js'
import { Aviso, BotonCargando, Campo, Encabezado } from '../componentes.jsx'
import { CATEGORIAS } from '../../tienda/textos.js'
import Cargando from '../../compartido/componentes/Cargando.jsx'

/** Valores del formulario a partir de un producto (o vacíos, para uno nuevo). */
function valoresIniciales(producto) {
  return {
    nombre: producto?.nombre ?? '',
    frase: producto?.frase ?? '',
    descripcion: producto?.descripcion ?? '',
    categoria: producto?.categoria ?? 'collares',
    materialId: producto?.materialId ?? '',
    coleccionId: producto?.coleccionId ?? '',
    precio: producto?.precio ?? '',
    stock: producto?.stock ?? 0,
    modoDisponibilidad: producto?.modoDisponibilidad ?? 'automatico',
    waterproof: producto?.waterproof ?? false,
    destacado: producto?.destacado ?? false,
  }
}

/** Convierte los valores del formulario en el cuerpo que espera la API (números como números, etc.). */
function cuerpoParaApi(valores) {
  return {
    ...valores,
    precio: Number(valores.precio),
    stock: Number(valores.stock),
    coleccionId: valores.coleccionId || null,
  }
}

/** Fotos del producto. La subida se habilita en la etapa 6 (Cloudinary). */
function Fotos({ fotos }) {
  return (
    <fieldset className="grupo">
      <legend className="grupo__titulo">Fotos</legend>
      {fotos.length > 0 ? (
        <ul className="fotos-panel">
          {fotos.map((foto, indice) => (
            <li key={foto.publicId}>
              <img src={foto.url} alt={`Foto ${indice + 1}`} />
              {indice === 0 && <span className="etiqueta">Principal</span>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="grupo__texto">Todavía no tiene fotos.</p>
      )}
      <Aviso>
        La subida de fotos (hasta 5, con orden) se habilita cuando conectemos Cloudinary. Para
        publicar hace falta al menos una.
      </Aviso>
    </fieldset>
  )
}

export default function FormProducto() {
  const { id } = useParams()
  const esNuevo = !id
  const navegar = useNavigate()

  const materiales = useCarga('/api/admin-materiales')
  const colecciones = useCarga('/api/admin-colecciones')
  const [producto, setProducto] = useState(null)
  const [crudos, setCrudos] = useState(valoresIniciales(null))
  const [errorCarga, setErrorCarga] = useState(null)
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' })
  const [guardando, setGuardando] = useState(false)
  const [confirmarEliminar, setConfirmarEliminar] = useState(false)

  // Al editar, se carga el producto y se llenan los campos.
  useEffect(() => {
    if (esNuevo) return undefined
    let vigente = true
    pedirAdmin(`/api/admin-productos?id=${id}`).then(
      (p) => {
        if (!vigente) return
        setProducto(p)
        setCrudos(valoresIniciales(p))
      },
      (err) => vigente && setErrorCarga(err),
    )
    return () => {
      vigente = false
    }
  }, [id, esNuevo])

  /**
   * En un producto nuevo, mientras no se elija material, se usa el primero de
   * la lista (y su waterproof por defecto). Se calcula en cada dibujo en vez
   * de copiarlo con un useEffect.
   */
  const primerMaterial = materiales.datos?.[0]
  const conValoresPorDefecto = (v) =>
    esNuevo && !v.materialId && primerMaterial
      ? { ...v, materialId: primerMaterial.id, waterproof: primerMaterial.waterproofPorDefecto }
      : v
  const valores = conValoresPorDefecto(crudos)

  /** Cambia un campo (y fija los valores por defecto, si todavía no se habían tocado). */
  function cambiar(campo, valor) {
    setCrudos((v) => ({ ...conValoresPorDefecto(v), [campo]: valor }))
  }

  /** Al elegir material, se marca waterproof según el material (especificación). */
  function cambiarMaterial(materialId) {
    const material = materiales.datos?.find((m) => m.id === materialId)
    setCrudos((v) => ({
      ...v,
      materialId,
      waterproof: material?.waterproofPorDefecto ?? v.waterproof,
    }))
  }

  async function guardar(evento) {
    evento.preventDefault()
    setGuardando(true)
    setMensaje({ tipo: '', texto: '' })
    try {
      if (esNuevo) {
        const creado = await pedirAdmin('/api/admin-productos', {
          metodo: 'POST',
          cuerpo: cuerpoParaApi(valores),
        })
        // Se pasa a la pantalla de edición del producto recién creado.
        navegar(`/gestion/productos/${creado.id}`, { replace: true })
      } else {
        const actualizado = await pedirAdmin(`/api/admin-productos?id=${id}`, {
          metodo: 'PATCH',
          cuerpo: cuerpoParaApi(valores),
        })
        setProducto(actualizado)
        setMensaje({ tipo: 'ok', texto: 'Cambios guardados.' })
      }
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err.message })
    } finally {
      setGuardando(false)
    }
  }

  async function cambiarEstado(estado) {
    setMensaje({ tipo: '', texto: '' })
    try {
      const actualizado = await pedirAdmin(`/api/admin-productos?id=${id}`, {
        metodo: 'PATCH',
        cuerpo: { estado },
      })
      setProducto(actualizado)
      setConfirmarEliminar(false)
      setMensaje({
        tipo: 'ok',
        texto:
          estado === 'publicado'
            ? 'Publicado: ya se ve en la tienda.'
            : 'Pasado a borrador: ya no se ve en la tienda.',
      })
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err.message })
    }
  }

  async function eliminar() {
    try {
      await pedirAdmin(`/api/admin-productos?id=${id}`, { metodo: 'DELETE' })
      navegar('/gestion', { replace: true })
    } catch (err) {
      setConfirmarEliminar(false)
      setMensaje({ tipo: 'error', texto: err.message })
    }
  }

  if (errorCarga) {
    return (
      <>
        <Aviso tipo="error">{errorCarga.message}</Aviso>
        <Link to="/gestion">Volver a productos</Link>
      </>
    )
  }
  if (!esNuevo && !producto) return <Cargando texto="Cargando el producto…" />

  return (
    <>
      <title>{esNuevo ? 'Nuevo producto · Gestión' : `${producto.nombre} · Gestión`}</title>
      <p className="volver">
        <Link to="/gestion">← Productos</Link>
      </p>
      <Encabezado titulo={esNuevo ? 'Nuevo producto' : producto.nombre} />

      {!esNuevo && (
        <div className="estado-producto">
          <span className={`insignia insignia--${producto.estado}`}>
            {producto.estado === 'publicado' ? 'Publicado' : 'Borrador'}
          </span>
          {producto.estado === 'publicado' ? (
            <>
              <a href={`/producto/${producto.slug}`} target="_blank" rel="noreferrer">
                Ver en la tienda
              </a>
              <button
                type="button"
                className="boton boton--secundario"
                onClick={() => cambiarEstado('borrador')}
              >
                Pasar a borrador
              </button>
            </>
          ) : (
            <button
              type="button"
              className="boton boton--principal"
              onClick={() => cambiarEstado('publicado')}
            >
              Publicar
            </button>
          )}
        </div>
      )}

      <Aviso tipo={mensaje.tipo || 'info'}>{mensaje.texto}</Aviso>

      <form className="formulario formulario--ancho" onSubmit={guardar}>
        <fieldset className="grupo">
          <legend className="grupo__titulo">La pieza</legend>
          <Campo
            etiqueta="Nombre"
            ayuda="Como en el catálogo: «Collar de acero dorado con dije de mariquita»."
          >
            <input
              value={valores.nombre}
              onChange={(e) => cambiar('nombre', e.target.value)}
              maxLength={80}
              required
            />
          </Campo>
          <Campo etiqueta="Frase (opcional)" ayuda="Una bajada corta: «Para todos los días».">
            <input
              value={valores.frase}
              onChange={(e) => cambiar('frase', e.target.value)}
              maxLength={120}
            />
          </Campo>
          <Campo
            etiqueta="Descripción (opcional)"
            ayuda={`${valores.descripcion.length} de 600 caracteres.`}
          >
            <textarea
              rows={4}
              value={valores.descripcion}
              onChange={(e) => cambiar('descripcion', e.target.value)}
              maxLength={600}
            />
          </Campo>
          <div className="campos-fila">
            <Campo etiqueta="Categoría">
              <select
                value={valores.categoria}
                onChange={(e) => cambiar('categoria', e.target.value)}
              >
                {CATEGORIAS.map((c) => (
                  <option key={c.valor} value={c.valor}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo etiqueta="Material">
              <select
                value={valores.materialId}
                onChange={(e) => cambiarMaterial(e.target.value)}
                required
              >
                {!materiales.datos && <option value="">Cargando materiales…</option>}
                {(materiales.datos ?? []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nombre}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo etiqueta="Colección (opcional)">
              <select
                value={valores.coleccionId}
                onChange={(e) => cambiar('coleccionId', e.target.value)}
              >
                <option value="">Sin colección</option>
                {(colecciones.datos ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </Campo>
          </div>
        </fieldset>

        <fieldset className="grupo">
          <legend className="grupo__titulo">Precio y stock</legend>
          <div className="campos-fila">
            <Campo
              etiqueta="Precio ($)"
              ayuda={
                producto?.descuento?.vigente
                  ? `Con descuento: ${formatearPrecio(producto.precioFinal)}`
                  : undefined
              }
            >
              <input
                type="number"
                inputMode="numeric"
                min="1"
                step="1"
                value={valores.precio}
                onChange={(e) => cambiar('precio', e.target.value)}
                required
              />
            </Campo>
            <Campo etiqueta="Stock" ayuda="También se ajusta con − y + en la lista.">
              <input
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                value={valores.stock}
                onChange={(e) => cambiar('stock', e.target.value)}
                required
              />
            </Campo>
          </div>
          <div className="opciones" role="radiogroup" aria-label="Disponibilidad en la tienda">
            <label className="opcion">
              <input
                type="radio"
                name="modo"
                checked={valores.modoDisponibilidad === 'automatico'}
                onChange={() => cambiar('modoDisponibilidad', 'automatico')}
              />
              <span>
                <strong>Automática</strong> · Disponible, Últimas unidades o Agotado, según el
                stock.
              </span>
            </label>
            <label className="opcion">
              <input
                type="radio"
                name="modo"
                checked={valores.modoDisponibilidad === 'consultar'}
                onChange={() => cambiar('modoDisponibilidad', 'consultar')}
              />
              <span>
                <strong>Consultar disponibilidad</strong> · No muestra el estado. Para piezas a
                pedido.
              </span>
            </label>
          </div>
        </fieldset>

        <fieldset className="grupo">
          <legend className="grupo__titulo">Etiquetas</legend>
          <label className="opcion">
            <input
              type="checkbox"
              checked={valores.waterproof}
              onChange={(e) => cambiar('waterproof', e.target.checked)}
            />
            <span>
              <strong>Waterproof</strong> · Resiste el agua.
            </span>
          </label>
          <label className="opcion">
            <input
              type="checkbox"
              checked={valores.destacado}
              onChange={(e) => cambiar('destacado', e.target.checked)}
            />
            <span>
              <strong>Destacado</strong> · Aparece en el inicio. El orden se elige en «Destacados».
            </span>
          </label>
        </fieldset>

        {!esNuevo && <Fotos fotos={producto.fotos} />}

        <div className="formulario__acciones">
          <BotonCargando cargando={guardando}>
            {esNuevo ? 'Crear como borrador' : 'Guardar cambios'}
          </BotonCargando>
          {esNuevo && (
            <span className="formulario__nota">
              Después vas a poder sumarle fotos y publicarlo.
            </span>
          )}
        </div>
      </form>

      {!esNuevo && (
        <section className="zona-peligro" aria-labelledby="titulo-eliminar">
          <h2 id="titulo-eliminar" className="grupo__titulo">
            Eliminar
          </h2>
          {confirmarEliminar ? (
            <>
              <p>
                Esto borra el producto y sus fotos, y <strong>no se puede deshacer</strong>. Si solo
                querés que no se vea en la tienda (por ejemplo, porque se agotó), pasalo a borrador:
                conserva todo y lo podés volver a publicar.
              </p>
              <div className="formulario__acciones">
                {producto.estado === 'publicado' && (
                  <button
                    type="button"
                    className="boton boton--principal"
                    onClick={() => cambiarEstado('borrador')}
                  >
                    Pasar a borrador
                  </button>
                )}
                <button type="button" className="boton boton--peligro" onClick={eliminar}>
                  Eliminar igual
                </button>
                <button
                  type="button"
                  className="link-boton"
                  onClick={() => setConfirmarEliminar(false)}
                >
                  Cancelar
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              className="boton boton--peligro"
              onClick={() => setConfirmarEliminar(true)}
            >
              Eliminar producto
            </button>
          )}
        </section>
      )}
    </>
  )
}
