/*
 * Inicio.jsx  (VERSIÓN PROVISORIA — etapa 1)
 *
 * Página de inicio de la tienda. Por ahora es una portada simple que sirve
 * para comprobar que la base funciona: tipografías, colores, separador e
 * imagen de muestra. En la etapa de la tienda se reemplaza por el inicio
 * real (presentación de la marca, colecciones, destacados y novedades).
 *
 * Ruta: /
 * Recibe: nada. Devuelve: la portada.
 */
import { IconoConcha } from '../../compartido/componentes/Iconos.jsx'
import Separador from '../../compartido/componentes/Separador.jsx'
import './Inicio.css'

export default function Inicio() {
  return (
    <main className="inicio contenedor">
      <header className="inicio__marca">
        <span className="inicio__concha">
          <IconoConcha tamano={40} />
        </span>
        <h1>Nacar Atelier</h1>
        <p className="etiqueta inicio__lugar">Mendoza · Envíos a todo el país</p>
      </header>

      <figure className="inicio__foto">
        {/* Foto de muestra provisoria. Ancho y alto fijos para reservar el
            lugar y que la página no "salte" mientras carga. */}
        <img src="/img/muestra-nacar.jpeg" alt="Concha de nácar" width="447" height="447" />
      </figure>

      <p className="inicio__lema">Diseño delicado y atemporal</p>

      <Separador />

      <section className="inicio__pronto" aria-labelledby="titulo-pronto">
        <h2 id="titulo-pronto" className="manuscrita inicio__pronto-titulo">
          Muy pronto
        </h2>
        <p>
          Estamos preparando la tienda. Mientras tanto, escribinos por{' '}
          <a href="https://www.instagram.com/nacar_atelier_/" target="_blank" rel="noreferrer">
            Instagram
          </a>
          .
        </p>
      </section>
    </main>
  )
}
