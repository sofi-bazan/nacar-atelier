/*
 * tests/integracion/admin-seguridad.test.js
 *
 * CHECKLIST de seguridad para TODOS los endpoints de gestión y todos sus
 * métodos: sin sesión dan 401, y con sesión pero desde otro sitio (o sin
 * X-Requested-With) dan 403. Si mañana se agrega un endpoint admin nuevo,
 * hay que sumarlo a esta lista.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { ObjectId } from 'mongodb'
import adminProductos from '../../netlify/functions/admin-productos.js'
import adminStock from '../../netlify/functions/admin-stock.js'
import adminDescuentos from '../../netlify/functions/admin-descuentos.js'
import adminColecciones from '../../netlify/functions/admin-colecciones.js'
import adminMateriales from '../../netlify/functions/admin-materiales.js'
import adminConfiguracion from '../../netlify/functions/admin-configuracion.js'
import cloudinaryFirma from '../../netlify/functions/cloudinary-firma.js'
import {
  iniciarBase,
  detenerBase,
  cargarDatos,
  pedirPanel,
  sesionDePrueba,
} from './ayudantes/base-de-prueba.js'

const ID = String(new ObjectId())

/** [nombre, handler, método, ruta] de cada operación de gestión. */
const OPERACIONES = [
  ['admin-productos', adminProductos, 'GET', '/api/admin-productos'],
  ['admin-productos', adminProductos, 'POST', '/api/admin-productos'],
  ['admin-productos', adminProductos, 'PATCH', `/api/admin-productos?id=${ID}`],
  ['admin-productos', adminProductos, 'PUT', '/api/admin-productos'],
  ['admin-productos', adminProductos, 'DELETE', `/api/admin-productos?id=${ID}`],
  ['admin-stock', adminStock, 'POST', '/api/admin-stock'],
  ['admin-descuentos', adminDescuentos, 'POST', '/api/admin-descuentos'],
  ['admin-colecciones', adminColecciones, 'GET', '/api/admin-colecciones'],
  ['admin-colecciones', adminColecciones, 'POST', '/api/admin-colecciones'],
  ['admin-colecciones', adminColecciones, 'PATCH', `/api/admin-colecciones?id=${ID}`],
  ['admin-colecciones', adminColecciones, 'PUT', '/api/admin-colecciones'],
  ['admin-colecciones', adminColecciones, 'DELETE', `/api/admin-colecciones?id=${ID}`],
  ['admin-materiales', adminMateriales, 'GET', '/api/admin-materiales'],
  ['admin-materiales', adminMateriales, 'POST', '/api/admin-materiales'],
  ['admin-materiales', adminMateriales, 'PATCH', `/api/admin-materiales?id=${ID}`],
  ['admin-materiales', adminMateriales, 'DELETE', `/api/admin-materiales?id=${ID}`],
  ['admin-configuracion', adminConfiguracion, 'GET', '/api/admin-configuracion'],
  ['admin-configuracion', adminConfiguracion, 'PATCH', '/api/admin-configuracion'],
  ['cloudinary-firma', cloudinaryFirma, 'POST', '/api/cloudinary-firma'],
]

let db
let cookie

beforeAll(async () => {
  db = await iniciarBase()
  await cargarDatos(db)
  cookie = await sesionDePrueba(db)
})

afterAll(detenerBase)

/** Cuerpo de relleno para los métodos que lo llevan. */
const cuerpoPara = (metodo) => (['GET', 'DELETE'].includes(metodo) ? undefined : {})

describe('CHECKLIST: endpoints de gestión', () => {
  it('sin cookie, todos dan 401', async () => {
    for (const [nombre, handler, metodo, ruta] of OPERACIONES) {
      const { estado } = await pedirPanel(handler, ruta, { metodo, cuerpo: cuerpoPara(metodo) })
      expect(estado, `${metodo} ${nombre}`).toBe(401)
    }
  })

  it('con una cookie inventada, todos dan 401', async () => {
    for (const [nombre, handler, metodo, ruta] of OPERACIONES) {
      const { estado } = await pedirPanel(handler, ruta, {
        metodo,
        cuerpo: cuerpoPara(metodo),
        cookie: 'nacar_sesion=esto.no.sirve',
      })
      expect(estado, `${metodo} ${nombre}`).toBe(401)
    }
  })

  it('con sesión pero desde otro sitio, todos dan 403 (CSRF)', async () => {
    for (const [nombre, handler, metodo, ruta] of OPERACIONES) {
      const { estado } = await pedirPanel(handler, ruta, {
        metodo,
        cuerpo: cuerpoPara(metodo),
        cookie,
        origen: 'https://sitio-malo.com',
      })
      expect(estado, `${metodo} ${nombre}`).toBe(403)
    }
  })

  it('con sesión pero sin X-Requested-With, todos dan 403 (CSRF)', async () => {
    for (const [nombre, handler, metodo, ruta] of OPERACIONES) {
      const { estado } = await pedirPanel(handler, ruta, {
        metodo,
        cuerpo: cuerpoPara(metodo),
        cookie,
        sinCsrf: true,
      })
      expect(estado, `${metodo} ${nombre}`).toBe(403)
    }
  })

  it('nada cambió en la base después de todos esos intentos', async () => {
    expect(await db.collection('productos').countDocuments()).toBe(30)
    expect(await db.collection('materiales').countDocuments()).toBe(8)
    expect(await db.collection('colecciones').countDocuments()).toBe(7)
  })
})
