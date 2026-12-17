/*
 * gestion/paginas/Tienda.jsx  →  /gestion/tienda
 *
 * Datos de la tienda: WhatsApp, Instagram, umbral de "Últimas unidades" y
 * los textos (presentación del inicio, Nosotras, Envíos y Cambios).
 * Si un texto queda vacío, la tienda muestra uno por defecto.
 *
 * Datos: /api/admin-configuracion.
 */
import { useState } from 'react'
import { pedirAdmin } from '../api.js'
import { useCarga } from '../useCarga.js'
import { Aviso, BotonCargando, Campo, Encabezado } from '../componentes.jsx'
import { TEXTOS_POR_DEFECTO } from '../../tienda/textos.js'
import Cargando from '../../compartido/componentes/Cargando.jsx'

/** Textos editables: [clave, título, ayuda, renglones del campo]. */
const TEXTOS = [
  ['presentacion', 'Presentación (inicio)', 'Debajo del lema, en la portada.', 3],
  ['nosotras', 'Nosotras', 'Separá los párrafos con una línea en blanco.', 8],
  ['envios', 'Envíos (Cómo comprar)', 'Formas y costos de envío.', 4],
  ['cambios', 'Cambios (Cómo comprar)', 'Condiciones para cambiar una pieza.', 4],
]

/** Muestra un número wa.me de forma legible: 5492612508683 → +54 9 261 250-8683. */
function whatsappLegible(numero) {
  const m = /^549(\d{3})(\d{3})(\d{4})$/.exec(numero ?? '')
  return m ? `+54 9 ${m[1]} ${m[2]}-${m[3]}` : (numero ?? '')
}

export default function Tienda() {
  const { datos, error } = useCarga('/api/admin-configuracion')
  // Lo que la dueña editó (null mientras no tocó nada).
  const [editados, setValores] = useState(null)
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' })
  const [guardando, setGuardando] = useState(false)

  // Los campos muestran lo editado o, si todavía no tocó nada, lo que vino de
  // la API. Se calcula en cada dibujo (no se copia a otro estado con un
  // useEffect: eso haría un dibujo de más y podría quedar desincronizado).
  const valores =
    editados ??
    (datos && {
      whatsapp: whatsappLegible(datos.whatsapp),
      instagram: datos.instagram,
      umbralUltimasUnidades: datos.umbralUltimasUnidades,
      textos: Object.fromEntries(TEXTOS.map(([clave]) => [clave, datos.textos[clave] ?? ''])),
    })

  async function guardar(evento) {
    evento.preventDefault()
    setGuardando(true)
    setMensaje({ tipo: '', texto: '' })
    try {
      const guardada = await pedirAdmin('/api/admin-configuracion', {
        metodo: 'PATCH',
        cuerpo: { ...valores, umbralUltimasUnidades: Number(valores.umbralUltimasUnidades) },
      })
      setValores({
        ...valores,
        whatsapp: whatsappLegible(guardada.whatsapp),
        instagram: guardada.instagram,
      })
      setMensaje({ tipo: 'ok', texto: 'Listo: los cambios ya se ven en la tienda.' })
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err.message })
    } finally {
      setGuardando(false)
    }
  }

  return (
    <>
      <title>Datos de la tienda · Gestión</title>
      <Encabezado titulo="Datos de la tienda" />
      <Aviso tipo="error">{error?.message}</Aviso>
      {!valores && !error && <Cargando texto="Cargando los datos de la tienda…" />}

      {valores && (
        <form className="formulario formulario--ancho" onSubmit={guardar}>
          <fieldset className="grupo">
            <legend className="grupo__titulo">Contacto</legend>
            <div className="campos-fila">
              <Campo
                etiqueta="WhatsApp para las consultas"
                ayuda="Como quieras: 261 250-8683 o +54 9 261…"
              >
                <input
                  type="tel"
                  value={valores.whatsapp}
                  onChange={(e) => setValores({ ...valores, whatsapp: e.target.value })}
                />
              </Campo>
              <Campo etiqueta="Instagram" ayuda="El usuario, con o sin @.">
                <input
                  value={valores.instagram}
                  onChange={(e) => setValores({ ...valores, instagram: e.target.value })}
                  autoCapitalize="none"
                />
              </Campo>
            </div>
          </fieldset>

          <fieldset className="grupo">
            <legend className="grupo__titulo">Stock</legend>
            <Campo
              etiqueta="Mostrar «Últimas unidades» con este stock o menos"
              ayuda="Con 0 no se muestra nunca: solo Disponible o Agotado."
            >
              <input
                type="number"
                min="0"
                max="10"
                value={valores.umbralUltimasUnidades}
                onChange={(e) => setValores({ ...valores, umbralUltimasUnidades: e.target.value })}
              />
            </Campo>
          </fieldset>

          <fieldset className="grupo">
            <legend className="grupo__titulo">Textos</legend>
            {TEXTOS.map(([clave, titulo, ayuda, renglones]) => (
              <Campo
                key={clave}
                etiqueta={titulo}
                ayuda={`${ayuda} Si lo dejás vacío, se muestra uno por defecto.`}
              >
                <textarea
                  rows={renglones}
                  value={valores.textos[clave]}
                  placeholder={TEXTOS_POR_DEFECTO[clave]}
                  maxLength={3000}
                  onChange={(e) =>
                    setValores({
                      ...valores,
                      textos: { ...valores.textos, [clave]: e.target.value },
                    })
                  }
                />
              </Campo>
            ))}
          </fieldset>

          <Aviso tipo={mensaje.tipo || 'info'}>{mensaje.texto}</Aviso>
          <div className="formulario__acciones">
            <BotonCargando cargando={guardando}>Guardar</BotonCargando>
          </div>
        </form>
      )}
    </>
  )
}
