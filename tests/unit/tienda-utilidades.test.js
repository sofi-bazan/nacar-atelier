/*
 * tests/unit/tienda-utilidades.test.js
 *
 * Funciones sin pantalla de la tienda: formato de precios, mensajes y links
 * de WhatsApp, lista guardada en el navegador y textos.
 */
import { describe, it, expect } from 'vitest'
import { formatearPrecio } from '../../src/compartido/formato.js'
import {
  linkWhatsapp,
  mensajeLista,
  mensajeProducto,
  totalEstimado,
} from '../../src/tienda/whatsapp.js'
import { leerLista, guardarLista, CLAVE, itemDesdeProducto } from '../../src/tienda/lista.js'
import { combinarTextos, TEXTOS_POR_DEFECTO } from '../../src/tienda/textos.js'

/** Un almacén falso con la misma forma que localStorage. */
function almacen(inicial = {}) {
  const datos = { ...inicial }
  return {
    getItem: (clave) => datos[clave] ?? null,
    setItem: (clave, valor) => {
      datos[clave] = valor
    },
    datos,
  }
}

const ID = 'a1b2c3d4e5f60718293a4b5c'

describe('formatearPrecio', () => {
  it('usa el punto de miles de Argentina y sin decimales', () => {
    expect(formatearPrecio(20000)).toBe('$20.000')
    expect(formatearPrecio(1250000)).toBe('$1.250.000')
    expect(formatearPrecio(800)).toBe('$800')
  })
})

describe('mensajes de WhatsApp', () => {
  it('la lista tiene el formato exacto de la especificación', () => {
    const items = [
      { nombre: 'Collar de acero dorado con dije de mariquita', cantidad: 1, precioFinal: 20000 },
      { nombre: 'Pulsera de acero blanco', cantidad: 2, precioFinal: 12000 },
    ]
    expect(mensajeLista(items)).toBe(
      [
        '¡Hola, Nacar Atelier! Quiero consultar por:',
        '• Collar de acero dorado con dije de mariquita x1 — $20.000',
        '• Pulsera de acero blanco x2 — $24.000',
        'Total estimado: $44.000',
      ].join('\n'),
    )
    expect(totalEstimado(items)).toBe(44000)
  })

  it('una pieza: con nombre y precio final', () => {
    const mensaje = mensajeProducto({
      nombre: 'Aros de nácar',
      precioFinal: 6800,
      disponibilidad: 'disponible',
    })
    expect(mensaje).toBe('¡Hola, Nacar Atelier! Quiero consultar por: Aros de nácar ($6.800)')
  })

  it('en modo "consultar disponibilidad" pregunta la disponibilidad', () => {
    const mensaje = mensajeProducto({
      nombre: 'Collar',
      precioFinal: 1000,
      disponibilidad: 'consultar',
    })
    expect(mensaje).toMatch(/consultar la disponibilidad de: Collar/)
  })

  it('el link codifica el mensaje: un "&" en el nombre no agrega parámetros', () => {
    const enlace = linkWhatsapp('5492612508683', 'Hola & chau\nOtra línea')
    expect(enlace).toBe('https://wa.me/5492612508683?text=Hola%20%26%20chau%0AOtra%20l%C3%ADnea')
    expect(new URL(enlace).searchParams.get('text')).toBe('Hola & chau\nOtra línea')
  })

  it('sin un número válido no hay link', () => {
    expect(linkWhatsapp('', 'x')).toBeNull()
    expect(linkWhatsapp('261 250-8683', 'x')).toBeNull()
    expect(linkWhatsapp('javascript:alert(1)', 'x')).toBeNull()
  })
})

describe('lista guardada en el navegador', () => {
  const valido = {
    id: ID,
    slug: 'aros',
    nombre: 'Aros',
    cantidad: 2,
    precioFinal: 8000,
    foto: '/img/x.jpg',
  }

  it('guarda y vuelve a leer', () => {
    const a = almacen()
    guardarLista([valido], a)
    expect(leerLista(a)).toEqual([valido])
  })

  it('un JSON roto o algo que no es una lista da una lista vacía', () => {
    expect(leerLista(almacen({ [CLAVE]: '{roto' }))).toEqual([])
    expect(leerLista(almacen({ [CLAVE]: '{"a":1}' }))).toEqual([])
    expect(leerLista(almacen())).toEqual([])
  })

  it('SEGURIDAD: descarta items manipulados', () => {
    const manipulados = [
      { ...valido, foto: 'javascript:alert(1)' },
      { ...valido, foto: 'data:text/html,<script>' },
      { ...valido, id: 'no-es-un-id' },
      { ...valido, cantidad: 999 },
      { ...valido, precioFinal: -5 },
      { ...valido, nombre: 'x'.repeat(500) },
      null,
      'texto',
    ]
    const a = almacen({ [CLAVE]: JSON.stringify([valido, ...manipulados]) })
    expect(leerLista(a)).toEqual([valido])
  })

  it('si el navegador no deja guardar, no rompe', () => {
    const lleno = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
    }
    expect(() => guardarLista([valido], lleno)).not.toThrow()
  })

  it('arma el item desde un producto de la API', () => {
    const item = itemDesdeProducto(
      { id: ID, slug: 'aros', nombre: 'Aros', precioFinal: 8000, fotos: [{ url: '/img/x.jpg' }] },
      3,
    )
    expect(item).toEqual({
      id: ID,
      slug: 'aros',
      nombre: 'Aros',
      cantidad: 3,
      precioFinal: 8000,
      foto: '/img/x.jpg',
    })
  })
})

describe('textos', () => {
  it('usa los de la configuración y completa los que faltan', () => {
    const textos = combinarTextos({ nosotras: 'Somos dos hermanas.', envios: '   ' })
    expect(textos.nosotras).toBe('Somos dos hermanas.')
    // Un texto vacío no pisa el de por defecto.
    expect(textos.envios).toBe(TEXTOS_POR_DEFECTO.envios)
    expect(textos.cambios).toBe(TEXTOS_POR_DEFECTO.cambios)
  })
})
