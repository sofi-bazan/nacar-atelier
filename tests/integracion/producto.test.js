/*
 * tests/integracion/producto.test.js
 *
 * GET /api/producto?slug=... (la ficha de un producto).
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import handler from '../../netlify/functions/producto.js'
import { iniciarBase, detenerBase, cargarDatos, pedir } from './ayudantes/base-de-prueba.js'

beforeAll(async () => {
  const db = await iniciarBase()
  await cargarDatos(db)
})

afterAll(detenerBase)

describe('GET /api/producto', () => {
  it('devuelve la ficha con descripción y la ficha del material', async () => {
    const { estado, cuerpo } = await pedir(handler, '/api/producto?slug=collar-de-agata-natural')
    expect(estado).toBe(200)
    expect(cuerpo.nombre).toBe('Collar de ágata natural')
    expect(cuerpo.descripcion).toBe('Collar elaborado con piedras redondas de ágata natural.')
    expect(cuerpo.material).toMatchObject({
      nombre: 'Piedras naturales',
      cuidados: expect.any(String),
      durabilidad: expect.any(String),
    })
    expect(cuerpo).not.toHaveProperty('stock')
  })

  it('un borrador responde 404, como si no existiera', async () => {
    const { estado } = await pedir(handler, '/api/producto?slug=pulsera-doble-de-acero-dorado')
    expect(estado).toBe(404)
  })

  it('un slug que no existe responde 404', async () => {
    const { estado, cuerpo } = await pedir(handler, '/api/producto?slug=no-existe')
    expect(estado).toBe(404)
    expect(cuerpo).toHaveProperty('error')
  })

  it('un slug mal formado o ausente responde 400', async () => {
    for (const ruta of ['/api/producto', '/api/producto?slug=../admin', '/api/producto?slug=ABC']) {
      const { estado } = await pedir(handler, ruta)
      expect(estado, ruta).toBe(400)
    }
  })

  it('solo acepta GET', async () => {
    const { estado } = await pedir(handler, '/api/producto?slug=x', { method: 'DELETE' })
    expect(estado).toBe(405)
  })
})
