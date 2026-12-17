/*
 * tests/unit/ayudantes/tienda.jsx
 *
 * Herramientas para los tests de la tienda (componentes de React):
 *   - producto(cambios): un producto de la API con valores de ejemplo.
 *   - simularApi(rutas): reemplaza fetch() por uno falso que responde según
 *     la ruta. Devuelve la función falsa, para ver qué se pidió.
 *   - mostrarEn(ruta): renderiza la app completa como si la URL fuera `ruta`.
 *   - limpiarTienda(): borra la caché de pedidos y la lista guardada.
 */
import { vi } from 'vitest'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../../../src/App.jsx'
import { vaciarCache } from '../../../src/compartido/api.js'

let contador = 0

/** Un producto como los que devuelve /api/productos. */
export function producto(cambios = {}) {
  contador += 1
  const id = contador.toString(16).padStart(24, '0')
  return {
    id,
    slug: `pieza-${contador}`,
    nombre: `Pieza ${contador}`,
    frase: '',
    categoria: 'collares',
    material: { id: 'a'.repeat(24), nombre: 'Acero blanco' },
    coleccion: null,
    precio: 10000,
    precioFinal: 10000,
    descuento: null,
    disponibilidad: 'disponible',
    etiquetas: [],
    waterproof: false,
    fotos: [{ url: '/img/muestra-nacar.jpeg', ancho: 447, alto: 447 }],
    ...cambios,
  }
}

/** Configuración de la tienda de ejemplo. */
export const CONFIGURACION = { whatsapp: '5492612508683', instagram: 'nacar_atelier_', textos: {} }

/**
 * Reemplaza fetch. `rutas` es un objeto ruta → datos (responde 200) o
 * ruta → { estado, cuerpo }. Se compara la ruta completa (con ?parámetros)
 * y, si no está, la ruta sin parámetros. Lo que no está responde 404.
 */
export function simularApi(rutas) {
  const todas = { '/api/configuracion': CONFIGURACION, ...rutas }
  const fetchFalso = vi.fn(async (url) => {
    const ruta = String(url)
    const sinParametros = ruta.split('?')[0]
    const respuesta = ruta in todas ? todas[ruta] : todas[sinParametros]
    if (respuesta === undefined) {
      return new Response(JSON.stringify({ error: 'No encontramos lo que buscabas.' }), {
        status: 404,
      })
    }
    const conEstado = respuesta && typeof respuesta === 'object' && 'estado' in respuesta
    return new Response(JSON.stringify(conEstado ? respuesta.cuerpo : respuesta), {
      status: conEstado ? respuesta.estado : 200,
    })
  })
  vi.stubGlobal('fetch', fetchFalso)
  return fetchFalso
}

/** Renderiza la app en esa ruta. */
export function mostrarEn(ruta) {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <App />
    </MemoryRouter>,
  )
}

/** Deja todo limpio entre tests. */
export function limpiarTienda() {
  vaciarCache()
  localStorage.clear()
  vi.unstubAllGlobals()
}
