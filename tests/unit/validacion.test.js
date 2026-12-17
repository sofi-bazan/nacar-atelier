/*
 * tests/unit/validacion.test.js
 *
 * Validación de entradas (_lib/validacion.js), con foco en la inyección NoSQL.
 */
import { describe, it, expect } from 'vitest'
import {
  esObjectIdValido,
  contieneOperadores,
  validar,
  leerParametros,
  esquemaFiltrosCatalogo,
  esquemaSlug,
} from '../../netlify/functions/_lib/validacion.js'

describe('esObjectIdValido', () => {
  it('acepta 24 caracteres hexadecimales', () => {
    expect(esObjectIdValido('65a1b2c3d4e5f60718293a4b')).toBe(true)
  })

  it('rechaza un texto de 12 caracteres (ObjectId.isValid lo aceptaría)', () => {
    expect(esObjectIdValido('aaaaaaaaaaaa')).toBe(false)
  })

  it('rechaza objetos, números y textos raros', () => {
    expect(esObjectIdValido({ $ne: null })).toBe(false)
    expect(esObjectIdValido(123)).toBe(false)
    expect(esObjectIdValido('65a1b2c3d4e5f60718293a4z')).toBe(false)
  })
})

describe('contieneOperadores', () => {
  it('detecta un operador de Mongo', () => {
    expect(contieneOperadores({ usuario: { $ne: null } })).toBe(true)
  })

  it('detecta claves con punto', () => {
    expect(contieneOperadores({ 'fotos.0.url': 'x' })).toBe(true)
  })

  it('busca también dentro de arrays y objetos anidados', () => {
    expect(contieneOperadores({ lista: [{ ok: 1 }, { $where: 'x' }] })).toBe(true)
  })

  it('deja pasar datos normales, aunque el VALOR tenga $ o puntos', () => {
    expect(contieneOperadores({ nombre: 'Precio $20.000', precio: 20000 })).toBe(false)
    expect(contieneOperadores('texto')).toBe(false)
    expect(contieneOperadores(null)).toBe(false)
  })
})

describe('leerParametros', () => {
  it('toma solo las claves conocidas y descarta las vacías', () => {
    const url = 'http://x/api/productos?categoria=aros&q=&utm_source=instagram'
    expect(leerParametros(url, ['categoria', 'q'])).toEqual({ categoria: 'aros' })
  })

  it('ignora el truco categoria[$ne]=... (no es la clave "categoria")', () => {
    const url = 'http://x/api/productos?categoria[$ne]=aros'
    expect(leerParametros(url, ['categoria'])).toEqual({})
  })
})

describe('esquemaFiltrosCatalogo', () => {
  it('acepta filtros válidos y recorta espacios de la búsqueda', () => {
    const r = validar(esquemaFiltrosCatalogo, { categoria: 'collares', q: '  perla  ' })
    expect(r).toEqual({ ok: true, datos: { categoria: 'collares', q: 'perla' } })
  })

  it('rechaza una categoría que no existe', () => {
    expect(validar(esquemaFiltrosCatalogo, { categoria: 'relojes' }).ok).toBe(false)
  })

  it('rechaza un objeto en lugar de texto (inyección NoSQL)', () => {
    expect(validar(esquemaFiltrosCatalogo, { categoria: { $ne: null } }).ok).toBe(false)
  })

  it('rechaza un id de material mal formado', () => {
    expect(validar(esquemaFiltrosCatalogo, { material: 'aaaaaaaaaaaa' }).ok).toBe(false)
  })

  it('rechaza búsquedas muy cortas o muy largas', () => {
    expect(validar(esquemaFiltrosCatalogo, { q: 'a' }).ok).toBe(false)
    expect(validar(esquemaFiltrosCatalogo, { q: 'a'.repeat(61) }).ok).toBe(false)
  })

  it('el mensaje de error dice qué campo falló', () => {
    const r = validar(esquemaFiltrosCatalogo, { orden: 'al-azar' })
    expect(r.ok).toBe(false)
    expect(r.mensaje).toMatch(/^orden:/)
  })
})

describe('esquemaSlug', () => {
  it('acepta un slug normal', () => {
    expect(validar(esquemaSlug, { slug: 'collar-de-agata-natural' }).ok).toBe(true)
  })

  it('rechaza mayúsculas, rutas y caracteres raros', () => {
    for (const slug of ['Collar', '../admin', 'collar--doble', 'collar de agata', '']) {
      expect(validar(esquemaSlug, { slug }).ok, slug).toBe(false)
    }
  })

  it('rechaza que falte', () => {
    expect(validar(esquemaSlug, {}).ok).toBe(false)
  })
})
