/*
 * main.jsx
 *
 * Punto de entrada del front: carga las fuentes y los estilos generales, y
 * monta la aplicación de React en el <div id="root"> de index.html.
 */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'

// Fuentes servidas desde el propio sitio (paquetes @fontsource), no desde
// Google Fonts: así la Content-Security-Policy puede ser más estricta y no se
// le pasa a terceros la IP de las clientas. Solo se cargan los pesos que se
// usan y solo el alfabeto latino ("latin-"), que ya incluye ñ, tildes y ¿¡.
import '@fontsource/cormorant-garamond/latin-300.css'
import '@fontsource/cormorant-garamond/latin-400.css'
import '@fontsource/cormorant-garamond/latin-400-italic.css'
import '@fontsource/cormorant-garamond/latin-500.css'
import '@fontsource/montserrat/latin-300.css'
import '@fontsource/montserrat/latin-400.css'
import '@fontsource/montserrat/latin-500.css'
import '@fontsource/great-vibes/latin-400.css'

import './estilos/variables.css'
import './estilos/base.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
