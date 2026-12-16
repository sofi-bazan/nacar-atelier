/*
 * tests/setup.js
 *
 * Se ejecuta antes de cada archivo de test (lo configura vite.config.js).
 * - Suma los "matchers" de jest-dom, como toBeInTheDocument().
 * - Después de cada test desmonta lo que se haya renderizado, para que un
 *   test no afecte al siguiente.
 */
import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

afterEach(() => {
  cleanup()
})
