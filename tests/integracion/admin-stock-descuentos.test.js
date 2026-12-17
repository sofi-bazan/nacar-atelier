/*
 * tests/integracion/admin-stock-descuentos.test.js
 *
 * POST /api/admin-stock (botones − y +) y POST /api/admin-descuentos.
 * Incluye pruebas de concurrencia: muchos toques al mismo tiempo no pueden
 * perder cambios ni dejar el stock en negativo.
 */
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { ObjectId } from 'mongodb'
import stock from '../../netlify/functions/admin-stock.js'
import descuentos from '../../netlify/functions/admin-descuentos.js'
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
let producto

beforeAll(async () => {
  db = await iniciarBase()
  cookie = await sesionDePrueba(db)
})

beforeEach(async () => {
  await db.collection('productos').deleteMany({})
  await cargarDatos(db)
  producto = await db.collection('productos').findOne({ nombre: 'Aros de nácar' })
})

afterAll(detenerBase)

/** Cambia el stock del producto. */
const tocar = (cambio, id = producto._id) =>
  pedirPanel(stock, '/api/admin-stock', { cuerpo: { id: String(id), cambio }, cookie })

/** Fija el stock directo en la base, para preparar cada caso. */
const fijarStock = (cantidad) =>
  db.collection('productos').updateOne({ _id: producto._id }, { $set: { stock: cantidad } })

/** Stock actual en la base. */
const stockActual = async () =>
  (await db.collection('productos').findOne({ _id: producto._id })).stock

describe('POST /api/admin-stock', () => {
  it('+ suma y − resta, y devuelve la disponibilidad nueva', async () => {
    await fijarStock(3)
    const mas = await tocar(1)
    expect(mas.estado).toBe(200)
    expect(mas.cuerpo).toMatchObject({ stock: 4, disponibilidad: 'disponible', alerta: null })

    await fijarStock(1)
    const menos = await tocar(-1)
    expect(menos.cuerpo).toMatchObject({ stock: 0, disponibilidad: 'agotado', alerta: 'agotado' })
  })

  it('acepta sumar varias unidades de una vez (llegó mercadería)', async () => {
    await fijarStock(0)
    expect((await tocar(10)).cuerpo.stock).toBe(10)
  })

  it('nunca deja el stock en negativo (409)', async () => {
    await fijarStock(0)
    const { estado } = await tocar(-1)
    expect(estado).toBe(409)
    expect(await stockActual()).toBe(0)

    await fijarStock(2)
    expect((await tocar(-3)).estado).toBe(409)
    expect(await stockActual()).toBe(2)
  })

  it('20 toques de + al mismo tiempo no pierden ninguno (cambio atómico)', async () => {
    await fijarStock(5)
    await Promise.all(Array.from({ length: 20 }, () => tocar(1)))
    expect(await stockActual()).toBe(25)
  })

  it('10 toques de − al mismo tiempo con stock 5: pasan 5 y el resto da 409', async () => {
    await fijarStock(5)
    const resultados = await Promise.all(Array.from({ length: 10 }, () => tocar(-1)))
    const estados = resultados.map((r) => r.estado)
    expect(estados.filter((e) => e === 200)).toHaveLength(5)
    expect(estados.filter((e) => e === 409)).toHaveLength(5)
    expect(await stockActual()).toBe(0)
  })

  it('rechaza cambio 0, decimales o texto (400) y un producto inexistente (404)', async () => {
    expect((await tocar(0)).estado).toBe(400)
    expect((await tocar(1.5)).estado).toBe(400)
    expect((await tocar('1')).estado).toBe(400)
    expect((await tocar(1, new ObjectId())).estado).toBe(404)
  })
})

describe('POST /api/admin-descuentos', () => {
  /** Aplica un descuento a esos productos. */
  const aplicar = (ids, descuento) =>
    pedirPanel(descuentos, '/api/admin-descuentos', {
      cuerpo: { ids: ids.map(String), descuento },
      cookie,
    })

  /** Fecha AAAA-MM-DD a `dias` de hoy. */
  const enDias = (dias) => new Date(Date.now() + dias * 86_400_000).toISOString().slice(0, 10)

  it('aplica el mismo descuento a varios productos y la tienda lo muestra', async () => {
    const otro = await db.collection('productos').findOne({ nombre: 'Collar de ágata natural' })
    const { estado, cuerpo } = await aplicar([producto._id, otro._id], {
      porcentaje: 15,
      hasta: enDias(7),
    })
    expect(estado).toBe(200)
    expect(cuerpo).toEqual({ actualizados: 2 })

    const tienda = (await pedir(productosPublicos, '/api/productos')).cuerpo
    const aros = tienda.find((p) => p.nombre === 'Aros de nácar')
    // 8000 con 15 % = 6800.
    expect(aros).toMatchObject({ precio: 8000, precioFinal: 6800 })
    expect(aros.etiquetas).toContain('oferta')
  })

  it('"hasta" vale hasta el final de ese día en Argentina', async () => {
    await aplicar([producto._id], { porcentaje: 10, hasta: '2099-12-31' })
    const doc = await db.collection('productos').findOne({ _id: producto._id })
    expect(doc.descuento.hasta.toISOString()).toBe('2100-01-01T03:00:00.000Z')
  })

  it('sin fecha de fin, no vence', async () => {
    await aplicar([producto._id], { porcentaje: 10, hasta: null })
    const doc = await db.collection('productos').findOne({ _id: producto._id })
    expect(doc.descuento).toEqual({ porcentaje: 10, hasta: null })
  })

  it('con descuento null, lo quita', async () => {
    await aplicar([producto._id], { porcentaje: 10, hasta: null })
    await aplicar([producto._id], null)
    const doc = await db.collection('productos').findOne({ _id: producto._id })
    expect(doc.descuento).toBeNull()
  })

  it('rechaza fechas pasadas o que no existen, porcentajes fuera de 1–90 y listas vacías', async () => {
    const casos = [
      [[producto._id], { porcentaje: 10, hasta: '2020-01-01' }],
      [[producto._id], { porcentaje: 10, hasta: '2099-02-30' }],
      [[producto._id], { porcentaje: 10, hasta: '31/12/2099' }],
      [[producto._id], { porcentaje: 95, hasta: null }],
      [[producto._id], { porcentaje: 0, hasta: null }],
      [[], { porcentaje: 10, hasta: null }],
    ]
    for (const [ids, descuento] of casos) {
      expect((await aplicar(ids, descuento)).estado, JSON.stringify(descuento)).toBe(400)
    }
  })

  it('si un producto no existe, no aplica a ninguno', async () => {
    const { estado } = await aplicar([producto._id, new ObjectId()], {
      porcentaje: 10,
      hasta: null,
    })
    expect(estado).toBe(400)
    const doc = await db.collection('productos').findOne({ _id: producto._id })
    expect(doc.descuento).toBeNull()
  })
})
