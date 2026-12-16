/*
 * Separador.jsx
 *
 * Separador de secciones al estilo del catálogo: una línea fina dorada con
 * una estrella de cuatro puntas en el medio.  ───── ✦ ─────
 *
 * Uso: <Separador />
 * Recibe: nada.
 * Devuelve: un <div> decorativo (oculto para lectores de pantalla).
 */
import { EstrellaCuatroPuntas } from './Iconos.jsx'
import './Separador.css'

export default function Separador() {
  return (
    <div className="separador" aria-hidden="true">
      <span className="separador__linea" />
      <EstrellaCuatroPuntas tamano={11} />
      <span className="separador__linea" />
    </div>
  )
}
