/*
 * tests/integracion/fotos-demo.test.js
 *
 * Los productos de prueba usan la foto de muestra (public/img/): con ella se
 * pueden publicar y eliminar, y la tienda la muestra. Usa el módulo de fotos
 * REAL (sin vi.mock), para comprobar que la foto de muestra no se intenta
 * borrar de Cloudinary.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import adminProductos from '../../netlify/functions/admin-productos.js'
import productosPublicos from '../../netlify/functions/productos.js'
import {
  iniciarBase,
  detenerBase,
  cargarDatos,
  pedirPanel,
  pedir,
  sesionDePrueba,
} from './ayudantes/base-de-prueba.js'

let db
let cookie

beforeAll(async () => {
  db = await iniciarBase()
  await cargarDatos(db)
  cookie = await sesionDePrueba(db)
})

afterAll(detenerBase)

describe('foto de muestra', () => {
  it('la tienda muestra la foto de muestra en cada producto', async () => {
    const { cuerpo } = await pedir(productosPublicos, '/api/productos')
    for (const producto of cuerpo) {
      expect(producto.fotos, producto.nombre).toEqual([
        { url: '/img/muestra-nacar.jpeg', ancho: 447, alto: 447 },
      ])
    }
  })

  it('un producto de prueba se puede pasar a borrador y volver a publicar', async () => {
    const doc = await db.collection('productos').findOne({ nombre: 'Aros de nácar' })
    const ruta = `/api/admin-productos?id=${doc._id}`
    expect(
      (
        await pedirPanel(adminProductos, ruta, {
          metodo: 'PATCH',
          cuerpo: { estado: 'borrador' },
          cookie,
        })
      ).estado,
    ).toBe(200)
    const { estado, cuerpo } = await pedirPanel(adminProductos, ruta, {
      metodo: 'PATCH',
      cuerpo: { estado: 'publicado' },
      cookie,
    })
    expect(estado).toBe(200)
    expect(cuerpo.estado).toBe('publicado')
  })

  it('el borrador de prueba también se puede publicar (tiene la foto de muestra)', async () => {
    const doc = await db
      .collection('productos')
      .findOne({ nombre: 'Pulsera doble de acero dorado' })
    expect(doc.estado).toBe('borrador')
    const { estado } = await pedirPanel(adminProductos, `/api/admin-productos?id=${doc._id}`, {
      metodo: 'PATCH',
      cuerpo: { estado: 'publicado' },
      cookie,
    })
    expect(estado).toBe(200)
  })

  it('un producto de prueba se puede eliminar (la foto de muestra no está en Cloudinary)', async () => {
    const doc = await db.collection('productos').findOne({ nombre: 'Collar de ágata natural' })
    const { estado } = await pedirPanel(adminProductos, `/api/admin-productos?id=${doc._id}`, {
      metodo: 'DELETE',
      cookie,
    })
    expect(estado).toBe(200)
    expect(await db.collection('productos').findOne({ _id: doc._id })).toBeNull()
  })
})
