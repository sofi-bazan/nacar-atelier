/*
 * scripts/lib/e2e.js
 *
 * Datos compartidos por el servidor de los tests de punta a punta
 * (scripts/servidor-e2e.js) y los tests (tests/e2e/). Están en un archivo
 * aparte porque si los tests importaran el script del servidor, lo
 * arrancarían.
 */

/** Puerto de la tienda en los tests (distinto del 8888 de `npm run dev`). */
export const PUERTO_E2E = 8899

/** Cuenta de administradora que crea el servidor de prueba. Solo existe en su base en memoria. */
export const USUARIO_E2E = 'e2e'
export const PASSWORD_E2E = 'contraseña-de-los-tests-e2e'
