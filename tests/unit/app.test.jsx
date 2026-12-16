// @vitest-environment jsdom
/*
 * tests/unit/app.test.jsx
 *
 * Tests de humo de las rutas: comprueban que cada ruta muestra la página
 * correcta. Usan un router en memoria (MemoryRouter) en vez de la URL real.
 */
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../../src/App.jsx'

/** Renderiza la app como si la URL fuera `ruta`. */
function renderEnRuta(ruta) {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <App />
    </MemoryRouter>,
  )
}

describe('Rutas de la app', () => {
  it('el inicio muestra el nombre de la marca, sin acento', () => {
    renderEnRuta('/')
    expect(screen.getByRole('heading', { level: 1, name: 'Nacar Atelier' })).toBeInTheDocument()
  })

  it('el link a Instagram se abre en otra pestaña sin pasar la referencia', () => {
    renderEnRuta('/')
    const link = screen.getByRole('link', { name: 'Instagram' })
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', expect.stringContaining('noreferrer'))
  })

  it('/gestion carga el panel de forma diferida', async () => {
    renderEnRuta('/gestion')
    // findBy espera a que termine la carga diferida (React.lazy).
    expect(await screen.findByRole('heading', { name: 'Gestión' })).toBeInTheDocument()
  })

  it('una ruta inexistente muestra la página no encontrada', () => {
    renderEnRuta('/esto-no-existe')
    expect(screen.getByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument()
  })
})
