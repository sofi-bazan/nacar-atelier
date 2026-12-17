/*
 * tests/unit/fotos.test.js
 *
 * Fotos de muestra y borrado de fotos (_lib/fotos.js). El borrado real en
 * Cloudinary se reemplaza por una función falsa (vi.mock).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { borrarDeCloudinary } from '../../netlify/functions/_lib/cloudinary.js'
import {
  FOTO_DEMO,
  esFotoDemo,
  borrarFotosDeCloudinary,
  fotosDemoPara,
} from '../../netlify/functions/_lib/fotos.js'

vi.mock('../../netlify/functions/_lib/cloudinary.js', () => ({ borrarDeCloudinary: vi.fn() }))

beforeEach(() => borrarDeCloudinary.mockReset().mockResolvedValue(undefined))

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
  it('a Cloudinary solo le pide borrar las fotos que son de Cloudinary', async () => {
    await borrarFotosDeCloudinary([FOTO_DEMO.publicId, 'nacar-atelier/productos/abc'])
    expect(borrarDeCloudinary).toHaveBeenCalledWith(['nacar-atelier/productos/abc'])
  })

  it('si Cloudinary falla, el error sube (así el producto no se borra)', async () => {
    borrarDeCloudinary.mockRejectedValueOnce(new Error('Cloudinary caído'))
    await expect(borrarFotosDeCloudinary(['nacar-atelier/productos/abc'])).rejects.toThrow(/caído/)
  })
})
