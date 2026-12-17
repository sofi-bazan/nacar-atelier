// @vitest-environment jsdom
/*
 * tests/unit/tienda-paginas.test.jsx
 *
 * Páginas de la tienda con la API simulada: inicio, catálogo, ficha, lista
 * de consulta y botón de consultas. Incluye el caso del checklist de
 * seguridad: un nombre con <script> se ve como texto.
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { producto, simularApi, mostrarEn, limpiarTienda } from './ayudantes/tienda.jsx'
import { CLAVE } from '../../src/tienda/lista.js'

beforeEach(limpiarTienda)

/** Guarda una lista en el navegador, como si la clienta la hubiera armado antes. */
function guardarListaPrevia(items) {
  localStorage.setItem(CLAVE, JSON.stringify(items))
}

describe('inicio', () => {
  it('muestra el lema, los destacados y solo las colecciones con piezas', async () => {
    const coleccion = { id: 'c'.repeat(24), nombre: 'Naturaleza', slug: 'naturaleza' }
    const mariquita = producto({ nombre: 'Collar con dije de mariquita', coleccion })
    simularApi({
      '/api/productos?destacados=1': [mariquita],
      '/api/productos': [mariquita, producto()],
      '/api/colecciones': [
        { ...coleccion, descripcion: '', orden: 1 },
        {
          id: 'd'.repeat(24),
          nombre: 'Brillo Sutil',
          slug: 'brillo-sutil',
          descripcion: '',
          orden: 2,
        },
      ],
    })
    mostrarEn('/')

    expect(
      screen.getByRole('heading', { level: 1, name: 'Diseño delicado y atemporal' }),
    ).toBeInTheDocument()
    const destacados = await screen.findByRole('region', { name: 'Destacados' })
    expect(within(destacados).getByText('Collar con dije de mariquita')).toBeInTheDocument()

    const colecciones = await screen.findByRole('region', { name: 'Colecciones' })
    expect(within(colecciones).getByRole('link', { name: /Naturaleza/ })).toHaveAttribute(
      'href',
      '/catalogo?coleccion=naturaleza',
    )
    // Brillo Sutil no tiene piezas: no aparece.
    expect(within(colecciones).queryByText('Brillo Sutil')).toBeNull()
  })
})

describe('catálogo', () => {
  it('esconde las categorías sin piezas y filtra al tocar una', async () => {
    const usuario = userEvent.setup()
    const collar = producto({ nombre: 'Collar uno', categoria: 'collares' })
    const aros = producto({ nombre: 'Aros uno', categoria: 'aros' })
    const fetchFalso = simularApi({
      '/api/productos': [collar, aros],
      '/api/productos?categoria=aros': [aros],
    })
    mostrarEn('/catalogo')

    const categorias = await screen.findByRole('navigation', { name: 'Categorías' })
    await within(categorias).findByRole('button', { name: 'Aros' })
    // No hay anillos en los datos: la categoría no se muestra.
    expect(within(categorias).queryByRole('button', { name: 'Anillos' })).toBeNull()

    await usuario.click(within(categorias).getByRole('button', { name: 'Aros' }))
    expect(await screen.findByText('1 pieza')).toBeInTheDocument()
    expect(screen.queryByText('Collar uno')).toBeNull()
    expect(fetchFalso).toHaveBeenCalledWith('/api/productos?categoria=aros', expect.anything())
  })

  it('CHECKLIST: un nombre con <script> se ve como texto y no se ejecuta', async () => {
    const nombre = '<script>alert(1)</script>'
    simularApi({ '/api/productos': [producto({ nombre })] })
    const { container } = mostrarEn('/catalogo')

    expect(await screen.findByText(nombre)).toBeInTheDocument()
    expect(container.querySelector('script')).toBeNull()
  })

  it('las agotadas se ven en gris y las ofertas muestran el precio tachado', async () => {
    simularApi({
      '/api/productos': [
        producto({ nombre: 'Agotada', disponibilidad: 'agotado', etiquetas: ['agotado'] }),
        producto({
          nombre: 'En oferta',
          precio: 15000,
          precioFinal: 12800,
          descuento: { porcentaje: 15, hasta: null },
          etiquetas: ['oferta'],
        }),
      ],
    })
    mostrarEn('/catalogo')

    const agotada = (await screen.findByText('Agotada')).closest('article')
    expect(agotada).toHaveClass('tarjeta--agotada')

    const oferta = screen.getByText('En oferta').closest('article')
    expect(within(oferta).getByText('-15 %')).toBeInTheDocument()
    expect(within(oferta).getByText('$15.000').tagName).toBe('DEL')
    expect(within(oferta).getByText('$12.800')).toBeInTheDocument()
  })
})

describe('ficha de producto', () => {
  const material = {
    id: 'a'.repeat(24),
    nombre: 'Acero blanco',
    durabilidad: 'Muy alta.',
    color: 'Plateado brillante.',
    resistenciaAgua: 'Muy alta. Waterproof.',
    idealPara: 'Uso diario.',
    cuidados: 'Paño seco.',
  }

  it('muestra la estructura de marca y la ficha del material', async () => {
    const pieza = producto({
      slug: 'aritos',
      nombre: 'Aritos de acero blanco',
      categoria: 'aros',
      frase: 'Para todos los días',
      material,
      waterproof: true,
    })
    simularApi({ '/api/producto?slug=aritos': { ...pieza, descripcion: 'Aritos pequeños.' } })
    mostrarEn('/producto/aritos')

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Aritos de acero blanco' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Para todos los días')).toBeInTheDocument()
    expect(screen.getByText('Disponible')).toBeInTheDocument()
    expect(screen.getByText(/Waterproof: resiste el agua/)).toBeInTheDocument()
    const ficha = screen.getByRole('region', { name: /Ficha del material/ })
    expect(within(ficha).getByText('Muy alta.')).toBeInTheDocument()
  })

  it('suma la pieza a la lista (y queda guardada en el navegador)', async () => {
    const usuario = userEvent.setup()
    const pieza = producto({ slug: 'collar', nombre: 'Collar de prueba', material })
    simularApi({ '/api/producto?slug=collar': pieza })
    mostrarEn('/producto/collar')

    await usuario.click(await screen.findByRole('button', { name: 'Sumar a mi lista' }))
    expect(screen.getByText('La sumamos a tu lista.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Sumar otra \(1 en tu lista\)/ })).toBeInTheDocument()

    const guardada = JSON.parse(localStorage.getItem(CLAVE))
    expect(guardada).toEqual([expect.objectContaining({ id: pieza.id, cantidad: 1 })])
  })

  it('el link de WhatsApp lleva el mensaje con la pieza y el precio', async () => {
    const pieza = producto({
      slug: 'collar',
      nombre: 'Collar de prueba',
      precioFinal: 20000,
      material,
    })
    simularApi({ '/api/producto?slug=collar': pieza })
    mostrarEn('/producto/collar')

    const enlace = await screen.findByRole('link', { name: 'Consultar por WhatsApp' })
    const url = new URL(enlace.getAttribute('href'))
    expect(url.origin + url.pathname).toBe('https://wa.me/5492612508683')
    expect(url.searchParams.get('text')).toBe(
      '¡Hola, Nacar Atelier! Quiero consultar por: Collar de prueba ($20.000)',
    )
    expect(enlace).toHaveAttribute('rel', 'noreferrer')
  })

  it('una agotada no se puede sumar y el botón pregunta si vuelve', async () => {
    const pieza = producto({
      slug: 'agotada',
      disponibilidad: 'agotado',
      etiquetas: ['agotado'],
      material,
    })
    simularApi({ '/api/producto?slug=agotada': pieza })
    mostrarEn('/producto/agotada')

    expect(await screen.findByRole('button', { name: 'Agotado' })).toBeDisabled()
    expect(screen.getByRole('link', { name: 'Consultar si vuelve' })).toBeInTheDocument()
  })

  it('en modo "Consultar disponibilidad" no muestra estado y el botón lo dice', async () => {
    const pieza = producto({ slug: 'a-pedido', disponibilidad: 'consultar', material })
    simularApi({ '/api/producto?slug=a-pedido': pieza })
    mostrarEn('/producto/a-pedido')

    expect(
      await screen.findByRole('link', { name: 'Consultar disponibilidad' }),
    ).toBeInTheDocument()
    expect(screen.queryByText('Disponible')).toBeNull()
  })

  it('una pieza que no existe muestra "Página no encontrada"', async () => {
    simularApi({})
    mostrarEn('/producto/no-existe')
    expect(await screen.findByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument()
  })
})

describe('lista de consulta', () => {
  it('actualiza los precios, deja afuera lo agotado y arma el mensaje', async () => {
    const collar = producto({ nombre: 'Collar', precioFinal: 18000 }) // el precio bajó
    const pulsera = producto({ nombre: 'Pulsera', precioFinal: 12000 })
    const agotada = producto({ nombre: 'Agotada', disponibilidad: 'agotado' })
    guardarListaPrevia([
      {
        id: collar.id,
        slug: collar.slug,
        nombre: 'Collar',
        cantidad: 1,
        precioFinal: 20000,
        foto: null,
      },
      {
        id: pulsera.id,
        slug: pulsera.slug,
        nombre: 'Pulsera',
        cantidad: 2,
        precioFinal: 12000,
        foto: null,
      },
      {
        id: agotada.id,
        slug: agotada.slug,
        nombre: 'Agotada',
        cantidad: 1,
        precioFinal: 5000,
        foto: null,
      },
      // Una que ya no está a la venta (no viene en la respuesta de la API).
      {
        id: 'f'.repeat(24),
        slug: 'vieja',
        nombre: 'Vieja',
        cantidad: 1,
        precioFinal: 1000,
        foto: null,
      },
    ])
    simularApi({ '/api/productos': [collar, pulsera, agotada] })
    mostrarEn('/lista')

    expect(await screen.findByText('Se agotó. No la incluimos en la consulta.')).toBeInTheDocument()
    expect(
      screen.getByText('Ya no está a la venta. No la incluimos en la consulta.'),
    ).toBeInTheDocument()
    // Total: 18.000 (precio nuevo) + 2 × 12.000 = 42.000.
    expect(screen.getByText('$42.000')).toBeInTheDocument()

    const enlace = screen.getByRole('link', { name: 'Consultar por WhatsApp' })
    expect(new URL(enlace.getAttribute('href')).searchParams.get('text')).toBe(
      [
        '¡Hola, Nacar Atelier! Quiero consultar por:',
        '• Collar x1 — $18.000',
        '• Pulsera x2 — $24.000',
        'Total estimado: $42.000',
      ].join('\n'),
    )
    expect(screen.getByText(/Es un total estimado/)).toBeInTheDocument()
  })

  it('cambia cantidades (entre 1 y 10) y quita piezas', async () => {
    const usuario = userEvent.setup()
    const collar = producto({ nombre: 'Collar', precioFinal: 10000 })
    guardarListaPrevia([
      {
        id: collar.id,
        slug: collar.slug,
        nombre: 'Collar',
        cantidad: 1,
        precioFinal: 10000,
        foto: null,
      },
    ])
    simularApi({ '/api/productos': [collar] })
    mostrarEn('/lista')

    const menos = await screen.findByRole('button', { name: 'Una menos' })
    expect(menos).toBeDisabled()
    await usuario.click(screen.getByRole('button', { name: 'Una más' }))
    await waitFor(() => expect(screen.getAllByText('$20.000').length).toBeGreaterThan(0))

    await usuario.click(screen.getByRole('button', { name: 'Quitar Collar de la lista' }))
    expect(await screen.findByText(/Tu lista está vacía/)).toBeInTheDocument()
  })

  it('si no hay conexión, avisa y usa los precios guardados', async () => {
    guardarListaPrevia([
      {
        id: 'e'.repeat(24),
        slug: 'collar',
        nombre: 'Collar',
        cantidad: 1,
        precioFinal: 9000,
        foto: null,
      },
    ])
    simularApi({ '/api/productos': { estado: 500, cuerpo: { error: 'x' } } })
    mostrarEn('/lista')
    expect(await screen.findByText(/No pudimos actualizar los precios/)).toBeInTheDocument()
    expect(screen.getByText('$9.000', { selector: '.lista__total-precio' })).toBeInTheDocument()
  })
})

describe('botón flotante de consultas', () => {
  it('con la lista vacía invita a escribir; con piezas, lleva a la lista', async () => {
    simularApi({ '/api/productos': [], '/api/productos?destacados=1': [], '/api/colecciones': [] })
    const { unmount } = mostrarEn('/')
    expect(await screen.findByRole('link', { name: 'Escribinos' })).toHaveAttribute(
      'href',
      expect.stringContaining('https://wa.me/5492612508683'),
    )
    unmount()

    guardarListaPrevia([
      { id: 'e'.repeat(24), slug: 'x', nombre: 'X', cantidad: 3, precioFinal: 1000, foto: null },
    ])
    mostrarEn('/')
    expect(await screen.findByRole('link', { name: /Mi lista \(3\)/ })).toHaveAttribute(
      'href',
      '/lista',
    )
  })
})
