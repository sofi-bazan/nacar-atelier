/*
 * playwright.config.js
 *
 * Configuración de los tests de punta a punta (tests/e2e/): un navegador de
 * verdad que usa la tienda y el panel como lo haría una persona, contra la
 * app completa (front + API + base).
 *
 * Correr: npm run test:e2e
 *   - Levanta solo el servidor de prueba (scripts/servidor-e2e.js) y lo
 *     apaga al terminar.
 *   - Prueba en tamaño celular (la mayoría de las visitas llegan desde
 *     Instagram en el celular).
 */
import { defineConfig, devices } from '@playwright/test'
import { PUERTO_E2E as PUERTO } from './scripts/lib/e2e.js'

export default defineConfig({
  testDir: './tests/e2e',
  // Los tests comparten la base del servidor: uno a la vez, en orden.
  fullyParallel: false,
  workers: 1,
  // En la CI, un reintento por si algo tarda de más; en tu compu, ninguno.
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  // Hasta 20 s para que aparezca algo: con `netlify dev` cada pedido a la API
  // tarda más de 1 s, y recargar el panel dispara varios.
  expect: { timeout: 20_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PUERTO}`,
    // Si un test falla, guarda captura y "traza" (paso a paso) para ver qué pasó.
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'celular', use: { ...devices['Pixel 7'] } }],
  webServer: {
    command: 'node scripts/servidor-e2e.js',
    url: `http://localhost:${PUERTO}`,
    // netlify dev tarda en arrancar la primera vez.
    timeout: 180_000,
    // En tu compu, si ya está corriendo, lo reusa; en la CI, siempre uno nuevo.
    reuseExistingServer: !process.env.CI,
  },
})
