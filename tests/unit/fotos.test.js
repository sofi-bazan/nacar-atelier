/*
 * tests/unit/fotos.test.js
 *
 * Foto de muestra y borrado de fotos (_lib/fotos.js).
 */
import { describe, it, expect } from 'vitest'
import {
  FOTO_DEMO,
  esFotoDemo,
  borrarFotosDeCloudinary,
  fotosDemoPara,
} from '../../netlify/functions/_lib/fotos.js'

describe('foto de muestra', () => {
  it('apunta al archivo de public/ y se reconoce como de muestra', () => {
    expect(FOTO_DEMO.url).toBe('/img/muestra-nacar.jpeg')
    expect(esFotoDemo(FOTO_DEMO.publicId)).toBe(true)
    expect(esFotoDemo('nacar-atelier/productos/abc')).toBe(false)
  })

  it('no se puede modificar por accidente (está congelada)', () => {
    expect(Object.isFrozen(FOTO_DEMO)).toBe(true)
  })
})

describe('fotosDemoPara', () => {
  it('los collares tienen dos fotos, en orden; el resto, una', () => {
    const collares = fotosDemoPara('collares')
    expect(collares.map((f) => f.orden)).toEqual([0, 1])
    expect(fotosDemoPara('pulseras')).toHaveLength(1)
    expect(fotosDemoPara('aros')[0].url).toBe('/img/muestra-nacar.jpeg')
  })

  it('todas se reconocen como de muestra (no se borran de Cloudinary)', () => {
    for (const categoria of ['collares', 'pulseras', 'aros', 'anillos']) {
      for (const foto of fotosDemoPara(categoria)) expect(esFotoDemo(foto.publicId)).toBe(true)
    }
  })
})

describe('borrarFotosDeCloudinary', () => {
  it('sin fotos, o solo con la de muestra, no hace nada', async () => {
    await expect(borrarFotosDeCloudinary([])).resolves.toBeUndefined()
    await expect(borrarFotosDeCloudinary([FOTO_DEMO.publicId])).resolves.toBeUndefined()
  })

  it('con fotos de Cloudinary falla a propósito hasta la etapa 6', async () => {
    await expect(
      borrarFotosDeCloudinary([FOTO_DEMO.publicId, 'nacar-atelier/productos/abc']),
    ).rejects.toThrow(/etapa 6/)
  })
})
