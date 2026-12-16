/*
 * tests/unit/csp.test.js
 *
 * Vigila que la Content-Security-Policy (definida en vite.config.js) siga
 * siendo estricta. Si alguien la afloja por error (por ejemplo, agregando
 * 'unsafe-inline' a los scripts para "arreglar" algo), este test falla.
 */
import { describe, it, expect } from 'vitest'
import { CSP } from '../../vite.config.js'

/** Devuelve el valor de una directiva de la CSP, por ejemplo "script-src". */
function directiva(nombre) {
  const parte = CSP.split(';')
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${nombre} `))
  return parte ? parte.slice(nombre.length + 1) : undefined
}

describe('Content-Security-Policy', () => {
  it('solo permite scripts propios, sin código en línea ni eval', () => {
    expect(directiva('script-src')).toBe("'self'")
  })

  it('no deja que la tienda se muestre dentro de un iframe (clickjacking)', () => {
    expect(directiva('frame-ancestors')).toBe("'none'")
  })

  it('solo carga imágenes propias o de Cloudinary', () => {
    expect(directiva('img-src')).toBe("'self' data: blob: https://res.cloudinary.com")
  })

  it('bloquea plugins y el cambio de la URL base', () => {
    expect(directiva('object-src')).toBe("'none'")
    expect(directiva('base-uri')).toBe("'self'")
  })
})
