/*
 * tests/unit/busqueda.test.js
 *
 * Armado del texto de búsqueda (_lib/busqueda.js).
 */
import { describe, it, expect } from 'vitest'
import { variantes, armarBusqueda } from '../../netlify/functions/_lib/busqueda.js'

describe('variantes', () => {
  it('de plural a singular', () => {
    expect(variantes('collares')).toContain('collar')
    expect(variantes('perlas')).toContain('perla')
    expect(variantes('aros')).toContain('aro')
  })

  it('de singular a plural', () => {
    expect(variantes('collar')).toContain('collares')
    expect(variantes('aro')).toContain('aros')
    expect(variantes('flor')).toContain('flores')
  })
})

describe('armarBusqueda', () => {
  it('saca las palabras vacías', () => {
    expect(armarBusqueda('collar de perla').split(' ')).not.toContain('de')
  })

  it('pasa a minúsculas y no repite variantes', () => {
    const palabras = armarBusqueda('PERLA perlas').split(' ')
    expect(palabras).toContain('perla')
    expect(new Set(palabras).size).toBe(palabras.length)
  })

  it('descarta comillas y guiones (que en $text cambian el significado)', () => {
    const resultado = armarBusqueda('"collar" -perla')
    expect(resultado).not.toMatch(/["-]/)
    expect(resultado).toContain('perla')
  })

  it('conserva las tildes (MongoDB las ignora al comparar)', () => {
    expect(armarBusqueda('ágata')).toContain('ágata')
  })

  it('si solo hay palabras vacías, queda vacío', () => {
    expect(armarBusqueda('de la')).toBe('')
  })
})
