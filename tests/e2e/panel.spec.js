/*
 * tests/e2e/panel.spec.js
 *
 * De punta a punta, como la dueña en el celular: login fallido, login,
 * alta de un producto y cambio de stock (y que la tienda lo refleje).
 */
import { test, expect } from '@playwright/test'
import { USUARIO_E2E, PASSWORD_E2E } from '../../scripts/lib/e2e.js'

/** Entra al panel con la cuenta de prueba. */
async function ingresar(page) {
  await page.goto('/gestion')
  await page.getByLabel('Usuario').fill(USUARIO_E2E)
  await page.getByLabel('Contraseña').fill(PASSWORD_E2E)
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Productos' })).toBeVisible()
}

test('con la contraseña incorrecta no entra', async ({ page }) => {
  await page.goto('/gestion')
  await page.getByLabel('Usuario').fill(USUARIO_E2E)
  await page.getByLabel('Contraseña').fill('una-contraseña-equivocada')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByText('Usuario o contraseña incorrectos.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Productos' })).toBeHidden()
})

test('la dueña da de alta un producto (queda como borrador)', async ({ page }) => {
  await ingresar(page)
  await page.getByRole('link', { name: 'Nuevo producto' }).click()

  await page.getByLabel('Nombre').fill('Anillo Luna de prueba')
  await page.getByLabel('Categoría').selectOption('anillos')
  await page.getByLabel('Precio ($)').fill('12500')
  await page.getByLabel('Stock', { exact: true }).fill('3')
  // El material se completa solo con el primero de la lista, cuando llega.
  await expect(page.getByLabel('Material')).not.toHaveValue('')
  await page.getByRole('button', { name: 'Crear como borrador' }).click()

  // Pasa a la edición del producto nuevo, en borrador.
  await expect(page.getByRole('heading', { name: 'Anillo Luna de prueba' })).toBeVisible()
  await expect(page.getByText('Borrador', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Publicar' })).toBeVisible()

  // Aparece en la lista del panel…
  await page.getByRole('link', { name: '← Productos' }).click()
  await expect(page.getByRole('link', { name: 'Anillo Luna de prueba' })).toBeVisible()

  // …pero no en la tienda (es borrador).
  await page.goto('/catalogo?q=luna')
  await expect(
    page.getByText('No encontramos piezas con esos filtros', { exact: false }),
  ).toBeVisible()
})

test('cambiar el stock con − se guarda y la tienda lo muestra', async ({ page }) => {
  // En los datos de prueba, esta pulsera tiene stock 1 ("Últimas unidades").
  const nombre = 'Pulsera de acero dorado con dijes de flores'
  await page.goto('/producto/pulsera-de-acero-dorado-con-dijes-de-flores')
  await expect(page.getByText('Últimas unidades').first()).toBeVisible()

  await ingresar(page)
  const stock = page.getByRole('group', { name: `Stock de ${nombre}` })
  await expect(stock).toContainText('1')
  await stock.getByRole('button', { name: 'Restar uno' }).click()
  await expect(stock).toContainText('0')
  // Con 0 ya no deja restar.
  await expect(stock.getByRole('button', { name: 'Restar uno' })).toBeDisabled()

  // Se guardó: al recargar el panel sigue en 0.
  await page.reload()
  await expect(page.getByRole('group', { name: `Stock de ${nombre}` })).toContainText('0')

  // Y la tienda la muestra agotada.
  await page.goto('/producto/pulsera-de-acero-dorado-con-dijes-de-flores')
  await expect(page.getByRole('button', { name: 'Agotado' })).toBeDisabled()

  // Se repone con + (así el test se puede repetir).
  await page.goto('/gestion')
  await page
    .getByRole('group', { name: `Stock de ${nombre}` })
    .getByRole('button', { name: 'Sumar uno' })
    .click()
  await expect(page.getByRole('group', { name: `Stock de ${nombre}` })).toContainText('1')
})
