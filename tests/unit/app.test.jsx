// @vitest-environment jsdom
/*
 * tests/unit/app.test.jsx
 *
 * Tests de humo de las rutas: cada ruta muestra la página correcta. Usan un
 * router en memoria y la API simulada (ver ayudantes/tienda.jsx).
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { screen } from '@testing-library/react'
import { simularApi, mostrarEn, limpiarTienda } from './ayudantes/tienda.jsx'

beforeEach(() => {
  limpiarTienda()
  simularApi({
    '/api/productos': [],
    '/api/productos?destacados=1': [],
    '/api/colecciones': [],
    '/api/materiales': [],
  })
})

describe('Rutas de la app', () => {
  it('el encabezado muestra la marca, sin acento, con link al inicio', () => {
    mostrarEn('/')
    expect(screen.getByRole('link', { name: 'Nacar Atelier, inicio' })).toHaveAttribute('href', '/')
  })

  it('los links externos (Instagram) se abren en otra pestaña sin pasar la referencia', async () => {
    mostrarEn('/')
    const link = await screen.findByRole('link', { name: '@nacar_atelier_' })
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', expect.stringContaining('noreferrer'))
  })

  it.each([
    ['/catalogo', 'Catálogo'],
    ['/lista', 'Mi lista'],
    ['/cuida-tu-joya', 'Cuidá tu joya'],
    ['/como-comprar', 'Cómo comprar'],
    ['/nosotras', 'Nosotras'],
  ])('%s muestra su página', async (ruta, titulo) => {
    mostrarEn(ruta)
    expect(await screen.findByRole('heading', { level: 1, name: titulo })).toBeInTheDocument()
  })

  it('/gestion carga el panel de forma diferida y, sin sesión, muestra el login', async () => {
    mostrarEn('/gestion')
    // findBy espera a que termine la carga diferida (React.lazy) y la consulta de la sesión.
    expect(await screen.findByRole('heading', { name: 'Ingresar' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Nacar Atelier, inicio' })).toBeNull()
  })

  it('una ruta inexistente muestra la página no encontrada', () => {
    mostrarEn('/esto-no-existe')
    expect(screen.getByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument()
  })
})
