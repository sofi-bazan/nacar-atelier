/*
 * tests/integracion/admin-fotos.test.js
 *
 * Fotos de un producto (PATCH /api/admin-productos con `fotos`) y la firma
 * de subida (POST /api/cloudinary-firma). Cloudinary se reemplaza por
 * funciones falsas: verificarFoto simula una foto ya subida y
 * borrarDeCloudinary registra qué se pidió borrar.
 */
import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest'
import adminProductos from '../../netlify/functions/admin-productos.js'
import firma from '../../netlify/functions/cloudinary-firma.js'
import { verificarFoto, borrarDeCloudinary } from '../../netlify/functions/_lib/cloudinary.js'
import {
  iniciarBase,
  detenerBase,
  cargarDatos,
  pedirPanel,
  sesionDePrueba,
} from './ayudantes/base-de-prueba.js'

// Mock parcial: las funciones que hablan con Cloudinary son falsas; el resto
// (firmarSubida, CARPETA, ErrorFoto) es el real.
vi.mock('../../netlify/functions/_lib/cloudinary.js', async (importOriginal) => ({
  ...(await importOriginal()),
  verificarFoto: vi.fn(),
  borrarDeCloudinary: vi.fn(),
}))

const { ErrorFoto } = await vi.importActual('../../netlify/functions/_lib/cloudinary.js')

let db
let cookie
let producto

/** public_id de una foto "subida" a Cloudinary. */
const subida = (nombre) => `nacar-atelier/productos/${nombre}`

beforeAll(async () => {
  db = await iniciarBase()
  cookie = await sesionDePrueba(db)
  process.env.CLOUDINARY_CLOUD_NAME = 'nube'
  process.env.CLOUDINARY_API_KEY = '123'
  process.env.CLOUDINARY_API_SECRET = 'secreto'
})

beforeEach(async () => {
  await db.collection('productos').deleteMany({})
  await cargarDatos(db)
  // Un borrador sin fotos, para probar desde cero.
  producto = await db.collection('productos').findOne({ nombre: 'Pulsera doble de acero dorado' })
  await db.collection('productos').updateOne({ _id: producto._id }, { $set: { fotos: [] } })

  // Cloudinary falso: toda foto "subida" existe, con su URL y tamaño reales.
  verificarFoto.mockReset().mockImplementation(async (publicId) => ({
    publicId,
    url: `https://res.cloudinary.com/nube/image/upload/v1/${publicId}.jpg`,
    ancho: 2000,
    alto: 1500,
  }))
  borrarDeCloudinary.mockReset().mockResolvedValue(undefined)
})

afterAll(detenerBase)

/** Manda la lista de fotos del producto. */
const guardarFotos = (fotos, id = producto._id) =>
  pedirPanel(adminProductos, `/api/admin-productos?id=${id}`, {
    metodo: 'PATCH',
    cuerpo: { fotos },
    cookie,
  })

describe('fotos de un producto', () => {
  it('suma fotos nuevas con los datos que da Cloudinary (no los del pedido)', async () => {
    const { estado, cuerpo } = await guardarFotos([subida('a'), subida('b')])
    expect(estado).toBe(200)
    expect(cuerpo.fotos).toEqual([
      {
        publicId: subida('a'),
        url: expect.stringContaining('res.cloudinary.com'),
        ancho: 2000,
        alto: 1500,
        orden: 0,
      },
      {
        publicId: subida('b'),
        url: expect.stringContaining('res.cloudinary.com'),
        ancho: 2000,
        alto: 1500,
        orden: 1,
      },
    ])
    expect(verificarFoto).toHaveBeenCalledTimes(2)
  })

  it('reordenar no vuelve a verificar ni borra nada', async () => {
    await guardarFotos([subida('a'), subida('b')])
    verificarFoto.mockClear()
    const { cuerpo } = await guardarFotos([subida('b'), subida('a')])
    expect(cuerpo.fotos.map((f) => [f.publicId, f.orden])).toEqual([
      [subida('b'), 0],
      [subida('a'), 1],
    ])
    expect(verificarFoto).not.toHaveBeenCalled()
    expect(borrarDeCloudinary).not.toHaveBeenCalled()
  })

  it('quitar una foto la borra de Cloudinary, después de guardar', async () => {
    await guardarFotos([subida('a'), subida('b')])
    const { cuerpo } = await guardarFotos([subida('b')])
    expect(cuerpo.fotos.map((f) => f.publicId)).toEqual([subida('b')])
    expect(borrarDeCloudinary).toHaveBeenCalledWith([subida('a')])
  })

  it('si el borrado en Cloudinary falla, el producto igual queda guardado', async () => {
    await guardarFotos([subida('a'), subida('b')])
    borrarDeCloudinary.mockRejectedValueOnce(new Error('Cloudinary caído'))
    const espia = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { estado } = await guardarFotos([subida('b')])
    expect(estado).toBe(200)
    const doc = await db.collection('productos').findOne({ _id: producto._id })
    expect(doc.fotos.map((f) => f.publicId)).toEqual([subida('b')])
    expect(espia).toHaveBeenCalled()
    espia.mockRestore()
  })

  it('una foto que Cloudinary no reconoce da 400 y no se guarda nada', async () => {
    verificarFoto.mockRejectedValueOnce(
      new ErrorFoto('No encontramos una de las fotos. Subila de nuevo.'),
    )
    const { estado, cuerpo } = await guardarFotos([subida('inventada')])
    expect(estado).toBe(400)
    expect(cuerpo.error).toMatch(/No encontramos/)
    const doc = await db.collection('productos').findOne({ _id: producto._id })
    expect(doc.fotos).toEqual([])
  })

  it('rechaza más de 5, repetidas, de otra carpeta o una foto de muestra nueva', async () => {
    const casos = {
      'más de 5': [1, 2, 3, 4, 5, 6].map((n) => subida(`f${n}`)),
      repetidas: [subida('a'), subida('a')],
      'otra carpeta': ['otra-cuenta/fotos/a'],
      'con caracteres raros': ['nacar-atelier/productos/../../x'],
      'foto de muestra nueva': ['demo/muestra-nacar'],
    }
    for (const [caso, fotos] of Object.entries(casos)) {
      expect((await guardarFotos(fotos)).estado, caso).toBe(400)
    }
  })

  it('un producto publicado no puede quedarse sin fotos', async () => {
    const publicado = await db
      .collection('productos')
      .findOne({ nombre: 'Collar de ágata natural' })
    const { estado, cuerpo } = await guardarFotos([], publicado._id)
    expect(estado).toBe(400)
    expect(cuerpo.error).toMatch(/borrador/)
  })

  it('con fotos ya se puede publicar', async () => {
    await guardarFotos([subida('a')])
    const { estado, cuerpo } = await pedirPanel(
      adminProductos,
      `/api/admin-productos?id=${producto._id}`,
      {
        metodo: 'PATCH',
        cuerpo: { estado: 'publicado' },
        cookie,
      },
    )
    expect(estado).toBe(200)
    expect(cuerpo.estado).toBe('publicado')
  })

  it('eliminar el producto borra sus fotos de Cloudinary', async () => {
    await guardarFotos([subida('a'), subida('b')])
    const { estado } = await pedirPanel(adminProductos, `/api/admin-productos?id=${producto._id}`, {
      metodo: 'DELETE',
      cookie,
    })
    expect(estado).toBe(200)
    expect(borrarDeCloudinary).toHaveBeenCalledWith([subida('a'), subida('b')])
  })
})

describe('POST /api/cloudinary-firma', () => {
  it('con sesión, da la firma para la carpeta del proyecto', async () => {
    const { estado, cuerpo } = await pedirPanel(firma, '/api/cloudinary-firma', { cookie })
    expect(estado).toBe(200)
    expect(cuerpo).toMatchObject({ nube: 'nube', clave: '123', folder: 'nacar-atelier/productos' })
    expect(cuerpo.firma).toMatch(/^[a-f0-9]{40}$/)
    expect(JSON.stringify(cuerpo)).not.toContain('secreto')
  })

  it('sin sesión da 401 y solo acepta POST', async () => {
    expect((await pedirPanel(firma, '/api/cloudinary-firma')).estado).toBe(401)
    expect(
      (await pedirPanel(firma, '/api/cloudinary-firma', { metodo: 'GET', cookie })).estado,
    ).toBe(405)
  })
})
