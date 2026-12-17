// @vitest-environment jsdom
/*
 * tests/unit/panel.test.jsx
 *
 * El panel (/gestion) con la API simulada: login, sesión vencida, lista de
 * productos con el stock, alta de un producto y recuperación de contraseña.
 *
 * La API falsa responde según "MÉTODO /ruta", y guarda cada pedido para
 * poder revisar qué mandó el panel (cuerpo y encabezados).
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { mostrarEn, limpiarTienda } from './ayudantes/tienda.jsx'

const MATERIAL = {
  id: 'a'.repeat(24),
  nombre: 'Acero blanco',
  waterproofPorDefecto: true,
  cantidadProductos: 1,
}

/** Un producto como lo devuelve /api/admin-productos. */
function productoAdmin(cambios = {}) {
  return {
    id: 'b'.repeat(24),
    slug: 'aritos',
    nombre: 'Aritos de acero blanco',
    frase: '',
    descripcion: '',
    categoria: 'aros',
    materialId: MATERIAL.id,
    coleccionId: null,
    precio: 8000,
    precioFinal: 8000,
    descuento: null,
    stock: 3,
    modoDisponibilidad: 'automatico',
    disponibilidad: 'disponible',
    alerta: null,
    estado: 'publicado',
    waterproof: true,
    destacado: false,
    ordenDestacado: null,
    fotos: [],
    ...cambios,
  }
}

/**
 * Reemplaza fetch. `rutas` es un objeto "MÉTODO /ruta" → función (cuerpo) que
 * devuelve [estado, datos]. Devuelve la lista de pedidos hechos.
 */
function simularPanel(rutas) {
  const pedidos = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url, opciones = {}) => {
      const metodo = opciones.method ?? 'GET'
      const ruta = String(url).split('?')[0]
      const cuerpo = opciones.body ? JSON.parse(opciones.body) : undefined
      pedidos.push({ metodo, url: String(url), cuerpo, encabezados: opciones.headers ?? {} })
      const manejar = rutas[`${metodo} ${ruta}`]
      const [estado, datos] = manejar
        ? manejar(cuerpo, String(url))
        : [404, { error: 'No existe.' }]
      return new Response(JSON.stringify(datos), { status: estado })
    }),
  )
  return pedidos
}

/** Respuestas de una sesión abierta con un producto. */
function sesionAbierta(extra = {}) {
  return {
    'GET /api/admin-sesion': () => [200, { usuario: 'duena' }],
    // Como la API real: con ?id= devuelve un producto; sin, la lista.
    'GET /api/admin-productos': (_cuerpo, url) =>
      url.includes('?id=')
        ? [200, productoAdmin({ id: url.split('?id=')[1], estado: 'borrador' })]
        : [200, { productos: [productoAdmin()], resumen: { agotados: 0, stockBajo: 0 } }],
    ...extra,
  }
}

beforeEach(limpiarTienda)

describe('acceso', () => {
  it('sin sesión muestra el login; con los datos correctos entra al panel', async () => {
    const usuario = userEvent.setup()
    let logueada = false
    const pedidos = simularPanel({
      'GET /api/admin-sesion': () =>
        logueada ? [200, { usuario: 'duena' }] : [401, { error: 'x' }],
      'POST /api/admin-login': (cuerpo) => {
        logueada = cuerpo.password === 'contraseña-correcta'
        return logueada
          ? [200, { usuario: 'duena' }]
          : [401, { error: 'Usuario o contraseña incorrectos.' }]
      },
      'GET /api/admin-productos': () => [
        200,
        { productos: [], resumen: { agotados: 0, stockBajo: 0 } },
      ],
    })
    mostrarEn('/gestion')

    await usuario.type(await screen.findByLabelText('Usuario'), 'duena')
    await usuario.type(screen.getByLabelText('Contraseña'), 'mal')
    await usuario.click(screen.getByRole('button', { name: 'Ingresar' }))
    expect(await screen.findByText('Usuario o contraseña incorrectos.')).toBeInTheDocument()
    // Después de un error, el campo de contraseña se vacía.
    expect(screen.getByLabelText('Contraseña')).toHaveValue('')

    await usuario.type(screen.getByLabelText('Contraseña'), 'contraseña-correcta')
    await usuario.click(screen.getByRole('button', { name: 'Ingresar' }))
    expect(await screen.findByRole('heading', { name: 'Productos' })).toBeInTheDocument()

    // SEGURIDAD: todos los pedidos del panel llevan el encabezado anti-CSRF.
    expect(pedidos.every((p) => p.encabezados['X-Requested-With'] === 'fetch')).toBe(true)
  })

  it('si la sesión vence en el medio, vuelve al login con un aviso', async () => {
    simularPanel({
      'GET /api/admin-sesion': () => [200, { usuario: 'duena' }],
      'GET /api/admin-productos': () => [401, { error: 'Tu sesión venció. Volvé a ingresar.' }],
    })
    mostrarEn('/gestion')
    expect(await screen.findByRole('heading', { name: 'Ingresar' })).toBeInTheDocument()
    expect(screen.getByText('Tu sesión venció. Volvé a ingresar.')).toBeInTheDocument()
  })

  it('recuperar: sin token avisa que el link no sirve', async () => {
    simularPanel({ 'GET /api/admin-sesion': () => [401, {}] })
    window.history.replaceState(null, '', '/gestion/recuperar')
    mostrarEn('/gestion/recuperar')
    expect(await screen.findByText('El link no es válido. Pedí uno nuevo.')).toBeInTheDocument()
  })

  it('recuperar: con el token del link, manda la contraseña nueva', async () => {
    const usuario = userEvent.setup()
    const token = 'x'.repeat(43)
    const pedidos = simularPanel({
      'GET /api/admin-sesion': () => [401, {}],
      'POST /api/admin-recuperar': () => [
        200,
        { mensaje: 'Listo: ya podés ingresar con tu contraseña nueva.' },
      ],
    })
    // El token viene después de "#", como en el link del mail.
    window.history.replaceState(null, '', `/gestion/recuperar#token=${token}`)
    mostrarEn('/gestion/recuperar')

    await usuario.type(await screen.findByLabelText('Contraseña nueva'), 'una-contraseña-nueva')
    await usuario.type(screen.getByLabelText('Repetila'), 'una-contraseña-nueva')
    await usuario.click(screen.getByRole('button', { name: 'Guardar contraseña' }))

    expect(await screen.findByText(/ya podés ingresar/)).toBeInTheDocument()
    expect(pedidos.at(-1).cuerpo).toEqual({
      accion: 'restablecer',
      token,
      nueva: 'una-contraseña-nueva',
    })
    // El token se saca de la barra de direcciones después de usarlo.
    expect(window.location.hash).toBe('')
  })
})

describe('carga', () => {
  it('mientras cargan los datos, cada pantalla muestra un indicador (nunca queda en blanco)', async () => {
    // Una API que nunca termina de responder los datos de las pantallas.
    vi.stubGlobal(
      'fetch',
      vi.fn((url) =>
        String(url).startsWith('/api/admin-sesion')
          ? Promise.resolve(new Response(JSON.stringify({ usuario: 'duena' }), { status: 200 }))
          : new Promise(() => {}),
      ),
    )
    for (const [ruta, texto] of [
      ['/gestion', 'Cargando productos…'],
      ['/gestion/destacados', 'Cargando destacados…'],
      ['/gestion/colecciones', 'Cargando colecciones…'],
      ['/gestion/materiales', 'Cargando materiales…'],
      ['/gestion/tienda', 'Cargando los datos de la tienda…'],
      ['/gestion/productos/bbbbbbbbbbbbbbbbbbbbbbbb', 'Cargando el producto…'],
    ]) {
      const { unmount } = mostrarEn(ruta)
      const indicador = await screen.findByText(texto)
      expect(indicador.closest('[role="status"]'), ruta).not.toBeNull()
      unmount()
    }
  })
})

describe('productos', () => {
  it('el + suma stock con admin-stock y actualiza el número', async () => {
    const usuario = userEvent.setup()
    const pedidos = simularPanel(
      sesionAbierta({
        'POST /api/admin-stock': (cuerpo) => [
          200,
          { id: cuerpo.id, stock: 3 + cuerpo.cambio, disponibilidad: 'disponible', alerta: null },
        ],
      }),
    )
    mostrarEn('/gestion')

    const stock = await screen.findByRole('group', { name: 'Stock de Aritos de acero blanco' })
    expect(within(stock).getByText('3')).toBeInTheDocument()
    await usuario.click(within(stock).getByRole('button', { name: 'Sumar uno' }))
    expect(await within(stock).findByText('4')).toBeInTheDocument()
    expect(pedidos.find((p) => p.metodo === 'POST').cuerpo).toEqual({
      id: 'b'.repeat(24),
      cambio: 1,
    })
  })

  it('con stock 0 no deja restar', async () => {
    simularPanel(
      sesionAbierta({
        'GET /api/admin-productos': () => [
          200,
          {
            productos: [productoAdmin({ stock: 0, alerta: 'agotado' })],
            resumen: { agotados: 1, stockBajo: 0 },
          },
        ],
      }),
    )
    mostrarEn('/gestion')
    expect(await screen.findByRole('button', { name: 'Restar uno' })).toBeDisabled()
    expect(screen.getByRole('button', { name: /1 agotado/ })).toBeInTheDocument()
  })

  it('crear un producto lo manda con números (no texto) y abre su edición', async () => {
    const usuario = userEvent.setup()
    const pedidos = simularPanel(
      sesionAbierta({
        'GET /api/admin-materiales': () => [200, [MATERIAL]],
        'GET /api/admin-colecciones': () => [200, []],
        'POST /api/admin-productos': (cuerpo) => [
          201,
          productoAdmin({ ...cuerpo, id: 'c'.repeat(24), estado: 'borrador' }),
        ],
      }),
    )
    mostrarEn('/gestion/productos/nuevo')

    await usuario.type(await screen.findByLabelText('Nombre'), 'Anillo Luna')
    await usuario.selectOptions(screen.getByLabelText('Categoría'), 'anillos')
    await usuario.type(screen.getByLabelText('Precio ($)'), '12000')
    await waitFor(() => expect(screen.getByLabelText('Material')).toHaveValue(MATERIAL.id))
    await usuario.click(screen.getByRole('button', { name: 'Crear como borrador' }))

    const alta = await waitFor(() => {
      const pedido = pedidos.find((p) => p.metodo === 'POST' && p.url === '/api/admin-productos')
      expect(pedido).toBeDefined()
      return pedido
    })
    expect(alta.cuerpo).toMatchObject({
      nombre: 'Anillo Luna',
      categoria: 'anillos',
      materialId: MATERIAL.id,
      precio: 12000,
      stock: 0,
      coleccionId: null,
      // Acero blanco es waterproof por defecto: el panel lo marca solo.
      waterproof: true,
    })
    expect(await screen.findByRole('button', { name: 'Publicar' })).toBeInTheDocument()
  })
})

describe('fotos de un producto', () => {
  /** Un producto con dos fotos de Cloudinary. */
  const conFotos = (ids) =>
    productoAdmin({
      estado: 'borrador',
      fotos: ids.map((publicId, orden) => ({
        publicId,
        url: `https://res.cloudinary.com/nube/image/upload/v1/${publicId}.jpg`,
        ancho: 800,
        alto: 800,
        orden,
      })),
    })
  const A = 'nacar-atelier/productos/a'
  const B = 'nacar-atelier/productos/b'

  /** API del panel con un producto que guarda las fotos que le mandan. */
  function apiConFotos() {
    let actual = conFotos([A, B])
    return simularPanel(
      sesionAbierta({
        'GET /api/admin-productos': () => [200, actual],
        'GET /api/admin-materiales': () => [200, [MATERIAL]],
        'GET /api/admin-colecciones': () => [200, []],
        'PATCH /api/admin-productos': (cuerpo) => {
          actual = conFotos(cuerpo.fotos)
          return [200, actual]
        },
      }),
    )
  }

  it('muestra las fotos en versión chica de Cloudinary y la primera como principal', async () => {
    apiConFotos()
    mostrarEn(`/gestion/productos/${'b'.repeat(24)}`)
    const primera = await screen.findByRole('img', { name: 'Foto 1 de 2' })
    expect(primera.getAttribute('src')).toContain('/upload/f_auto,q_auto,c_limit,w_240/')
    expect(screen.getByText('Principal')).toBeInTheDocument()
  })

  it('"Hacer principal" manda las fotos en el orden nuevo', async () => {
    const usuario = userEvent.setup()
    const pedidos = apiConFotos()
    mostrarEn(`/gestion/productos/${'b'.repeat(24)}`)
    await usuario.click(await screen.findByRole('button', { name: 'Hacer principal' }))
    await waitFor(() => expect(pedidos.some((p) => p.metodo === 'PATCH')).toBe(true))
    expect(pedidos.find((p) => p.metodo === 'PATCH').cuerpo).toEqual({ fotos: [B, A] })
  })

  it('quitar una foto pide confirmación y después manda la lista sin ella', async () => {
    const usuario = userEvent.setup()
    const pedidos = apiConFotos()
    mostrarEn(`/gestion/productos/${'b'.repeat(24)}`)
    await usuario.click(await screen.findByRole('button', { name: 'Quitar la foto 1' }))
    // Antes de confirmar no se mandó nada.
    expect(pedidos.some((p) => p.metodo === 'PATCH')).toBe(false)
    expect(screen.getByText(/no se puede deshacer/)).toBeInTheDocument()
    await usuario.click(screen.getByRole('button', { name: 'Quitar' }))
    await waitFor(() => expect(pedidos.some((p) => p.metodo === 'PATCH')).toBe(true))
    expect(pedidos.find((p) => p.metodo === 'PATCH').cuerpo).toEqual({ fotos: [B] })
    expect(await screen.findByText('Foto quitada.')).toBeInTheDocument()
  })
})
