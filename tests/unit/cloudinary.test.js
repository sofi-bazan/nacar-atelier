/*
 * tests/unit/cloudinary.test.js
 *
 * - La firma de subida (_lib/cloudinary.js): se puede verificar con la clave
 *   secreta, incluye la carpeta y los formatos, y no expone la clave secreta.
 * - Las URLs optimizadas de la tienda (src/compartido/cloudinary.js).
 * No hace pedidos a Cloudinary: la firma se calcula localmente.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { v2 as cloudinary } from 'cloudinary'
import { firmarSubida, CARPETA } from '../../netlify/functions/_lib/cloudinary.js'
import { urlFoto, srcSetFoto, esDeCloudinary } from '../../src/compartido/cloudinary.js'

const SECRETO = 'secreto-de-prueba-de-cloudinary'
let anteriores

beforeEach(() => {
  anteriores = { ...process.env }
  process.env.CLOUDINARY_CLOUD_NAME = 'nube-de-prueba'
  process.env.CLOUDINARY_API_KEY = '123456789012345'
  process.env.CLOUDINARY_API_SECRET = SECRETO
})

afterEach(() => {
  process.env = anteriores
})

describe('firmarSubida', () => {
  it('la firma corresponde a los parámetros con la clave secreta', () => {
    const datos = firmarSubida()
    const esperada = cloudinary.utils.api_sign_request(
      { timestamp: datos.timestamp, folder: datos.folder, allowed_formats: datos.allowed_formats },
      SECRETO,
    )
    expect(datos.firma).toBe(esperada)
  })

  it('fija la carpeta del proyecto y los formatos de imagen', () => {
    const datos = firmarSubida()
    expect(datos.folder).toBe(CARPETA)
    expect(datos.allowed_formats).toMatch(/jpg/)
    expect(datos.allowed_formats).not.toMatch(/svg|pdf|exe/)
  })

  it('SEGURIDAD: la respuesta nunca incluye la clave secreta', () => {
    expect(JSON.stringify(firmarSubida())).not.toContain(SECRETO)
  })

  it('si alguien cambia la carpeta, la firma ya no coincide', () => {
    const datos = firmarSubida()
    const conOtraCarpeta = cloudinary.utils.api_sign_request(
      {
        timestamp: datos.timestamp,
        folder: 'otra-carpeta',
        allowed_formats: datos.allowed_formats,
      },
      SECRETO,
    )
    expect(conOtraCarpeta).not.toBe(datos.firma)
  })

  it('sin las variables de entorno, no firma', () => {
    delete process.env.CLOUDINARY_API_SECRET
    expect(() => firmarSubida()).toThrow(/CLOUDINARY/)
  })
})

describe('URLs optimizadas', () => {
  const url = 'https://res.cloudinary.com/nube/image/upload/v123/nacar-atelier/productos/abc.jpg'

  it('agrega formato y calidad automáticos y el ancho', () => {
    expect(urlFoto(url, 400)).toBe(
      'https://res.cloudinary.com/nube/image/upload/f_auto,q_auto,c_limit,w_400/v123/nacar-atelier/productos/abc.jpg',
    )
  })

  it('arma el srcset con un ancho por versión', () => {
    expect(srcSetFoto(url, [400, 800])).toBe(`${urlFoto(url, 400)} 400w, ${urlFoto(url, 800)} 800w`)
  })

  it('las fotos de muestra (de public/) quedan igual y sin srcset', () => {
    expect(esDeCloudinary('/img/muestra-1.jpeg')).toBe(false)
    expect(urlFoto('/img/muestra-1.jpeg', 400)).toBe('/img/muestra-1.jpeg')
    expect(srcSetFoto('/img/muestra-1.jpeg', [400])).toBeUndefined()
  })
})
