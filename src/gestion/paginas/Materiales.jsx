/*
 * gestion/paginas/Materiales.jsx  →  /gestion/materiales
 *
 * Materiales y su ficha de cuidados (la que se ve en cada producto y en
 * "Cuidá tu joya"): crear, editar y eliminar. Un material que usan productos
 * no se puede eliminar (la API responde 409 con cuántos lo usan).
 *
 * Datos: /api/admin-materiales.
 */
import { useState } from 'react'
import { pedirAdmin } from '../api.js'
import { useCarga } from '../useCarga.js'
import { Aviso, BotonCargando, Campo, Encabezado } from '../componentes.jsx'
import Cargando from '../../compartido/componentes/Cargando.jsx'

/** Campos de la ficha, en el orden en que se muestran. */
const CAMPOS_FICHA = [
  ['durabilidad', 'Durabilidad', 'Muy alta. No se oxida ni se desgasta fácilmente.'],
  ['color', 'Color', 'Plateado brillante. No se opaca.'],
  ['resistenciaAgua', 'Resistencia al agua', 'Muy alta. Waterproof.'],
  ['idealPara', 'Ideal para', 'Uso diario. Pieles sensibles.'],
  ['cuidados', 'Cuidados', 'Limpiala suavemente con un paño seco.'],
]

/** Formulario de un material (para crear o editar). */
function FormMaterial({ material, onGuardado, onMensaje, onCancelar }) {
  const [valores, setValores] = useState(() => ({
    nombre: material?.nombre ?? '',
    durabilidad: material?.durabilidad ?? '',
    color: material?.color ?? '',
    resistenciaAgua: material?.resistenciaAgua ?? '',
    idealPara: material?.idealPara ?? '',
    cuidados: material?.cuidados ?? '',
    waterproofPorDefecto: material?.waterproofPorDefecto ?? false,
  }))
  const [guardando, setGuardando] = useState(false)

  async function guardar(evento) {
    evento.preventDefault()
    setGuardando(true)
    try {
      await pedirAdmin(
        material ? `/api/admin-materiales?id=${material.id}` : '/api/admin-materiales',
        {
          metodo: material ? 'PATCH' : 'POST',
          cuerpo: valores,
        },
      )
      onMensaje('ok', material ? 'Material guardado.' : 'Material creado.')
      onGuardado()
    } catch (err) {
      onMensaje('error', err.message)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <form className="formulario" onSubmit={guardar}>
      <Campo etiqueta="Nombre">
        <input
          value={valores.nombre}
          onChange={(e) => setValores({ ...valores, nombre: e.target.value })}
          maxLength={60}
          required
        />
      </Campo>
      {CAMPOS_FICHA.map(([campo, etiqueta, ejemplo]) => (
        <Campo key={campo} etiqueta={etiqueta}>
          <textarea
            rows={2}
            value={valores[campo]}
            placeholder={ejemplo}
            onChange={(e) => setValores({ ...valores, [campo]: e.target.value })}
            maxLength={campo === 'cuidados' ? 600 : 300}
          />
        </Campo>
      ))}
      <label className="opcion">
        <input
          type="checkbox"
          checked={valores.waterproofPorDefecto}
          onChange={(e) => setValores({ ...valores, waterproofPorDefecto: e.target.checked })}
        />
        <span>
          <strong>Waterproof por defecto</strong> · Al elegir este material en un producto, se marca
          Waterproof.
        </span>
      </label>
      <div className="formulario__acciones">
        <BotonCargando cargando={guardando}>
          {material ? 'Guardar' : 'Crear material'}
        </BotonCargando>
        {onCancelar && (
          <button type="button" className="link-boton" onClick={onCancelar}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  )
}

export default function Materiales() {
  const { datos, error, cargando, recargar } = useCarga('/api/admin-materiales')
  const [abierto, setAbierto] = useState(null) // id del material abierto, o 'nuevo'
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' })

  const avisar = (tipo, texto) => setMensaje({ tipo, texto })

  async function eliminar(material) {
    try {
      await pedirAdmin(`/api/admin-materiales?id=${material.id}`, { metodo: 'DELETE' })
      avisar('ok', 'Material eliminado.')
      setAbierto(null)
      recargar()
    } catch (err) {
      // 409: lo usan productos. El mensaje de la API dice cuántos.
      avisar('error', err.message)
    }
  }

  return (
    <>
      <title>Materiales · Gestión</title>
      <Encabezado
        titulo="Materiales"
        accion={
          abierto !== 'nuevo' && (
            <button
              type="button"
              className="boton boton--principal"
              onClick={() => setAbierto('nuevo')}
            >
              Nuevo material
            </button>
          )
        }
      />
      <p className="panel-texto">
        La ficha de cada material se ve en sus productos y en «Cuidá tu joya».
      </p>
      <Aviso tipo="error">{error?.message}</Aviso>
      <Aviso tipo={mensaje.tipo || 'info'}>{mensaje.texto}</Aviso>

      {abierto === 'nuevo' && (
        <section className="tarjeta-panel">
          <h2 className="grupo__titulo">Nuevo material</h2>
          <FormMaterial
            onGuardado={() => {
              setAbierto(null)
              recargar()
            }}
            onMensaje={avisar}
            onCancelar={() => setAbierto(null)}
          />
        </section>
      )}

      {cargando && <Cargando texto="Cargando materiales…" />}

      <ul className="orden">
        {(datos ?? []).map((m) => (
          <li key={m.id} className="orden__fila orden__fila--abrible">
            <span className="orden__nombre">
              {m.nombre}
              <span className="orden__detalle">
                {m.cantidadProductos} producto{m.cantidadProductos === 1 ? '' : 's'}
                {m.waterproofPorDefecto && ' · Waterproof'}
              </span>
            </span>
            <span className="orden__botones">
              <button
                type="button"
                className="link-boton"
                onClick={() => setAbierto(abierto === m.id ? null : m.id)}
                aria-expanded={abierto === m.id}
              >
                {abierto === m.id ? 'Cerrar' : 'Editar'}
              </button>
            </span>
            {abierto === m.id && (
              <div className="orden__edicion">
                <FormMaterial material={m} onGuardado={recargar} onMensaje={avisar} />
                <button
                  type="button"
                  className="link-boton link-boton--peligro"
                  onClick={() => eliminar(m)}
                  disabled={m.cantidadProductos > 0}
                  title={
                    m.cantidadProductos > 0
                      ? 'Lo usan productos: cambiales el material primero.'
                      : undefined
                  }
                >
                  Eliminar material
                </button>
                {m.cantidadProductos > 0 && (
                  <p className="campo__ayuda">
                    Para eliminarlo, primero cambiales el material a sus productos.
                  </p>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}
