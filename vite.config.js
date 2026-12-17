/*
 * vite.config.js
 *
 * Configuración de Vite (arma y sirve el front de React) y de Vitest (corre
 * los tests unitarios y de integración).
 *
 * - `npm run dev:front` levanta solo el front en http://localhost:5173.
 * - `npm run dev` (netlify dev) levanta el front + las funciones juntos en
 *   http://localhost:8888 y usa este mismo Vite por detrás.
 * - `npm run build` genera la carpeta dist/ que publica Netlify.
 */
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/*
 * SEGURIDAD: Content-Security-Policy (CSP). Le dice al navegador de qué
 * orígenes puede cargar cada cosa. Si alguien lograra inyectar un <script> o
 * un link a un script ajeno (XSS), el navegador se niega a ejecutarlo.
 *   - script-src 'self': solo nuestros propios scripts, nada en línea.
 *   - style-src 'unsafe-inline': React usa atributos style="" en algunos
 *     componentes; los estilos no ejecutan código, el riesgo es bajo.
 *   - img-src: nuestras imágenes, las fotos de Cloudinary y las vistas
 *     previas locales (blob:) del panel al elegir una foto.
 *   - font-src 'self': las fuentes se sirven desde el propio sitio.
 *   - connect-src: nuestra API y la subida directa a Cloudinary.
 *   - frame-ancestors 'none': nadie puede meter la tienda en un iframe
 *     (clickjacking).
 *   - form-action / base-uri: evitan que un formulario o un <base>
 *     inyectado mande datos a otro sitio.
 *   - object-src 'none': sin plugins viejos (Flash y similares).
 */
export const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://res.cloudinary.com",
  "font-src 'self'",
  "connect-src 'self' https://api.cloudinary.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ')

/**
 * Plugin de Vite que escribe dist/_headers con la CSP SOLO en el build que
 * hace Netlify (allá la variable NETLIFY vale "true"). Netlify suma este
 * archivo a los encabezados de netlify.toml.
 *
 * Por qué no siempre: `netlify dev` también lee dist/_headers si existe, y en
 * desarrollo Vite inyecta un script en línea para la recarga en caliente que
 * la CSP bloquearía. Si un `npm run build` local dejara el archivo, el
 * desarrollo se rompería sin motivo aparente.
 * Para generarlo en local y revisarlo: NETLIFY=true npm run build
 */
function encabezadoCSP() {
  return {
    name: 'nacar-csp-produccion',
    apply: (_config, { command }) => command === 'build' && process.env.NETLIFY === 'true',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: '_headers',
        source: `/*\n  Content-Security-Policy: ${CSP}\n`,
      })
    },
  }
}

/**
 * Plugin que completa %URL_SITIO% en index.html con la URL de la tienda
 * (para la vista previa al compartir, que exige URLs absolutas).
 *   - En Netlify: URL_SITIO (variable del proyecto) o, si falta, URL (la que
 *     Netlify define sola con la dirección principal del sitio).
 *   - En tu compu: http://localhost:8888.
 */
function urlSitioEnHtml() {
  const url = (process.env.URL_SITIO || process.env.URL || 'http://localhost:8888').replace(
    /\/+$/,
    '',
  )
  return {
    name: 'nacar-url-sitio',
    transformIndexHtml: {
      // 'pre': antes que Vite procese el HTML.
      order: 'pre',
      handler: (html) => html.replaceAll('%URL_SITIO%', url),
    },
  }
}

export default defineConfig({
  plugins: [react(), encabezadoCSP(), urlSitioEnHtml()],

  server: {
    port: 5173,
    // Si el 5173 está ocupado, falla en vez de usar otro puerto: netlify dev
    // espera encontrar el front justo ahí.
    strictPort: true,
  },

  build: {
    // SEGURIDAD: no se publican los source maps, así el código original
    // (con sus comentarios) no queda expuesto tal cual en producción.
    sourcemap: false,
  },

  test: {
    // Por defecto los tests corren en Node (para la API). Los tests de
    // componentes de React piden un navegador simulado agregando, en la
    // primera línea del archivo: // @vitest-environment jsdom
    environment: 'node',
    setupFiles: ['./tests/setup.js'],
    include: ['tests/unit/**/*.test.{js,jsx}', 'tests/integracion/**/*.test.{js,jsx}'],
    // Los tests de punta a punta (Playwright) se corren aparte.
    exclude: ['tests/e2e/**', 'node_modules/**'],
    // Los tests de integración levantan un MongoDB en memoria: la primera vez
    // lo descargan (unos 100 MB), así que se les da más tiempo para preparar.
    hookTimeout: 180_000,
    // bcrypt tarda ~0,5 s por operación a propósito (costo 12): los tests de
    // login hacen varias seguidas.
    testTimeout: 30_000,
  },
})
