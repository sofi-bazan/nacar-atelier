/*
 * tests/unit/slug.test.js
 *
 * Generación de slugs (_lib/slug.js).
 */
import { describe, it, expect } from 'vitest'
import { generarSlug } from '../../netlify/functions/_lib/slug.js'

describe('generarSlug', () => {
  it('pasa a minúsculas y cambia espacios por guiones', () => {
    expect(generarSlug('Collar de acero dorado')).toBe('collar-de-acero-dorado')
  })

  it('saca tildes, diéresis y la ñ', () => {
    expect(generarSlug('Ágata pingüino Ñandú')).toBe('agata-pinguino-nandu')
  })

  it('no deja guiones dobles ni en los extremos', () => {
    expect(generarSlug('  Dúo -- Dorado!  ')).toBe('duo-dorado')
  })

  it('cambia símbolos por guiones', () => {
    expect(generarSlug('Laminado en oro 18K / perlas')).toBe('laminado-en-oro-18k-perlas')
  })

  it('corta en 80 caracteres sin dejar un guion al final', () => {
    const slug = generarSlug('palabra '.repeat(20))
    expect(slug.length).toBeLessThanOrEqual(80)
    expect(slug.endsWith('-')).toBe(false)
  })

  it('un texto sin letras ni números queda vacío', () => {
    expect(generarSlug('¡¿?!')).toBe('')
  })
})
