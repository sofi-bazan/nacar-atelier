/*
 * tests/setup.js
 *
 * Se ejecuta antes de cada archivo de test (lo configura vite.config.js).
 * - Suma los "matchers" de jest-dom, como toBeInTheDocument().
 * - Después de cada test desmonta lo que se haya renderizado, para que un
 *   test no afecte al siguiente.
 * - En el navegador simulado (jsdom), reemplaza window.scrollTo, que jsdom
 *   no implementa (la tienda lo usa para volver arriba al cambiar de página).
 */
import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

if (typeof window !== 'undefined') {
  window.scrollTo = () => {}
}

afterEach(() => {
  cleanup()
})
