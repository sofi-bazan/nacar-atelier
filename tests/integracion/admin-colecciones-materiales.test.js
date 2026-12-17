/*
 * tests/integracion/admin-colecciones-materiales.test.js
 *
 * /api/admin-colecciones y /api/admin-materiales.
 */
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { ObjectId } from 'mongodb'
import colecciones from '../../netlify/functions/admin-colecciones.js'
import materiales from '../../netlify/functions/admin-materiales.js'
import {
  iniciarBase,
  detenerBase,
  cargarDatos,
  pedirPanel,
  sesionDePrueba,
} from './ayudantes/base-de-prueba.js'

let db
let cookie

beforeAll(async () => {
  db = await iniciarBase()
  cookie = await sesionDePrueba(db)
})

// Datos de prueba recién cargados en cada test.
beforeEach(async () => {
  for (const nombre of ['productos', 'materiales', 'colecciones']) {
    await db.collection(nombre).deleteMany({})
  }
  await cargarDatos(db)
})

afterAll(detenerBase)

/** Llama a un endpoint con sesión. */
const llamar = (handler, metodo, ruta, cuerpo) =>
  pedirPanel(handler, ruta, { metodo, cuerpo, cookie })

describe('/api/admin-colecciones', () => {
  it('lista las 7 colecciones en orden, con cuántos productos tiene cada una', async () => {
    const { estado, cuerpo } = await llamar(colecciones, 'GET', '/api/admin-colecciones')
    expect(estado).toBe(200)
    expect(cuerpo).toHaveLength(7)
    expect(cuerpo.find((c) => c.slug === 'piezas-esenciales').cantidadProductos).toBe(3)
    expect(cuerpo.find((c) => c.slug === 'brillo-sutil').cantidadProductos).toBe(0)
  })

  it('crea una colección al final; un nombre repetido da 409', async () => {
    const { estado, cuerpo } = await llamar(colecciones, 'POST', '/api/admin-colecciones', {
      nombre: 'Verano Dorado',
    })
    expect(estado).toBe(201)
    expect(cuerpo).toMatchObject({ slug: 'verano-dorado', orden: 8 })

    const repetida = await llamar(colecciones, 'POST', '/api/admin-colecciones', {
      nombre: 'Verano dorado',
    })
    expect(repetida.estado).toBe(409)
  })

  it('al renombrarla, el slug no cambia (los links compartidos siguen andando)', async () => {
    const naturaleza = await db.collection('colecciones').findOne({ slug: 'naturaleza' })
    const { cuerpo } = await llamar(
      colecciones,
      'PATCH',
      `/api/admin-colecciones?id=${naturaleza._id}`,
      {
        nombre: 'Naturaleza Viva',
      },
    )
    expect(cuerpo).toMatchObject({ nombre: 'Naturaleza Viva', slug: 'naturaleza' })
  })

  it('reordena con la lista completa; una lista incompleta da 400', async () => {
    const todas = await db.collection('colecciones').find().sort({ orden: 1 }).toArray()
    const invertidas = todas.map((c) => String(c._id)).reverse()

    const { estado, cuerpo } = await llamar(colecciones, 'PUT', '/api/admin-colecciones', {
      orden: invertidas,
    })
    expect(estado).toBe(200)
    expect(cuerpo[0].slug).toBe('complementos')

    const incompleta = await llamar(colecciones, 'PUT', '/api/admin-colecciones', {
      orden: invertidas.slice(1),
    })
    expect(incompleta.estado).toBe(400)
  })

  it('al eliminarla, sus productos quedan sin colección (y siguen existiendo)', async () => {
    const esenciales = await db.collection('colecciones').findOne({ slug: 'piezas-esenciales' })
    const { estado, cuerpo } = await llamar(
      colecciones,
      'DELETE',
      `/api/admin-colecciones?id=${esenciales._id}`,
    )
    expect(estado).toBe(200)
    expect(cuerpo).toEqual({ ok: true, productosSinColeccion: 3 })
    expect(await db.collection('productos').countDocuments({ coleccionId: esenciales._id })).toBe(0)
    expect(await db.collection('productos').countDocuments()).toBe(30)
  })

  it('404 si no existe', async () => {
    const ruta = `/api/admin-colecciones?id=${new ObjectId()}`
    expect((await llamar(colecciones, 'DELETE', ruta)).estado).toBe(404)
    expect((await llamar(colecciones, 'PATCH', ruta, { nombre: 'Otra' })).estado).toBe(404)
  })
})

describe('/api/admin-materiales', () => {
  it('lista los 8 materiales con su ficha y cuántos productos los usan', async () => {
    const { cuerpo } = await llamar(materiales, 'GET', '/api/admin-materiales')
    expect(cuerpo).toHaveLength(8)
    const blanco = cuerpo.find((m) => m.nombre === 'Acero blanco')
    expect(blanco).toMatchObject({ waterproofPorDefecto: true, cantidadProductos: 5 })
  })

  it('crea un material con su ficha', async () => {
    const { estado, cuerpo } = await llamar(materiales, 'POST', '/api/admin-materiales', {
      nombre: 'Plata 925',
      cuidados: 'Limpiala con un paño de plata.',
    })
    expect(estado).toBe(201)
    expect(cuerpo).toMatchObject({
      nombre: 'Plata 925',
      durabilidad: '',
      waterproofPorDefecto: false,
    })
  })

  it('un nombre repetido da 409, aunque cambien mayúsculas o tildes', async () => {
    const { estado } = await llamar(materiales, 'POST', '/api/admin-materiales', {
      nombre: 'ACERO blanco',
    })
    expect(estado).toBe(409)
  })

  it('edita la ficha', async () => {
    const dorado = await db.collection('materiales').findOne({ nombre: 'Acero dorado' })
    const { cuerpo } = await llamar(materiales, 'PATCH', `/api/admin-materiales?id=${dorado._id}`, {
      durabilidad: 'Alta.',
      waterproofPorDefecto: true,
    })
    expect(cuerpo).toMatchObject({ durabilidad: 'Alta.', waterproofPorDefecto: true })
  })

  it('no deja eliminar un material en uso (409), pero sí uno sin productos', async () => {
    const blanco = await db.collection('materiales').findOne({ nombre: 'Acero blanco' })
    const enUso = await llamar(materiales, 'DELETE', `/api/admin-materiales?id=${blanco._id}`)
    expect(enUso.estado).toBe(409)
    expect(enUso.cuerpo.error).toMatch(/5 productos/)

    const { cuerpo: nuevo } = await llamar(materiales, 'POST', '/api/admin-materiales', {
      nombre: 'Plata 925',
    })
    expect(
      (await llamar(materiales, 'DELETE', `/api/admin-materiales?id=${nuevo.id}`)).estado,
    ).toBe(200)
  })
})
