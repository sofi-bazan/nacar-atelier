/*
 * tests/e2e/consulta.spec.js
 *
 * De punta a punta, como una clienta en el celular: entra al catálogo, abre
 * una pieza, la suma a su lista y consulta por WhatsApp.
 * No se abre WhatsApp: se revisa el link (con el mensaje) que se abriría.
 */
import { test, expect } from '@playwright/test'

/** Mensaje que lleva un link de WhatsApp. */
function mensajeDe(href) {
  return new URL(href).searchParams.get('text')
}

test('una clienta arma su lista y consulta por WhatsApp', async ({ page }) => {
  // Entra al catálogo desde el inicio.
  await page.goto('/')
  await page.getByRole('link', { name: 'Ver el catálogo' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Catálogo' })).toBeVisible()

  // Filtra por collares y abre una pieza.
  await page
    .getByRole('navigation', { name: 'Categorías' })
    .getByRole('button', { name: 'Collares' })
    .click()
  await page.getByRole('link', { name: /Collar de ágata natural/ }).click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Collar de ágata natural' }),
  ).toBeVisible()
  await expect(page.getByText('$22.000').first()).toBeVisible()

  // La suma a la lista.
  await page.getByRole('button', { name: 'Sumar a mi lista' }).click()
  await expect(page.getByText('La sumamos a tu lista.')).toBeVisible()

  // El botón flotante ahora lleva a la lista.
  await page.getByRole('link', { name: /Mi lista \(1\)/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Mi lista' })).toBeVisible()

  // Suma otra unidad y revisa el total.
  await page.getByRole('button', { name: 'Una más' }).click()
  await expect(page.locator('.lista__total-precio')).toHaveText('$44.000')

  // El link de WhatsApp lleva el mensaje con el formato de la especificación.
  const enlace = page.getByRole('link', { name: 'Consultar por WhatsApp' })
  expect(mensajeDe(await enlace.getAttribute('href'))).toBe(
    [
      '¡Hola, Nacar Atelier! Quiero consultar por:',
      '• Collar de ágata natural x2 — $44.000',
      'Total estimado: $44.000',
    ].join('\n'),
  )
  await expect(enlace).toHaveAttribute('href', /^https:\/\/wa\.me\/5492612508683\?text=/)

  // La lista sigue ahí después de recargar (se guarda en el navegador).
  await page.reload()
  await expect(page.locator('.lista__total-precio')).toHaveText('$44.000')
})

test('desde la ficha se consulta directo por una pieza', async ({ page }) => {
  await page.goto('/producto/collar-de-agata-natural')
  const enlace = page.getByRole('link', { name: 'Consultar por WhatsApp' })
  expect(mensajeDe(await enlace.getAttribute('href'))).toBe(
    '¡Hola, Nacar Atelier! Quiero consultar por: Collar de ágata natural ($22.000)',
  )
})

test('una pieza agotada no se puede sumar a la lista', async ({ page }) => {
  // En los datos de prueba, esta pieza tiene stock 0.
  await page.goto('/producto/cadena-laminada-en-oro-con-dije-de-cubic')
  await expect(page.getByRole('button', { name: 'Agotado' })).toBeDisabled()
  await expect(page.getByRole('link', { name: 'Consultar si vuelve' })).toBeVisible()
})
