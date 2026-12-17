/*
 * tests/integracion/otros-endpoints.test.js
 *
 * GET /api/colecciones, /api/materiales y /api/configuracion.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import colecciones from '../../netlify/functions/colecciones.js'
import materiales from '../../netlify/functions/materiales.js'
import configuracion from '../../netlify/functions/configuracion.js'
import { iniciarBase, detenerBase, cargarDatos, pedir } from './ayudantes/base-de-prueba.js'

beforeAll(async () => {
  const db = await iniciarBase()
  await cargarDatos(db)
})

afterAll(detenerBase)

describe('GET /api/colecciones', () => {
  it('devuelve las 7 colecciones en su orden, con slug', async () => {
    const { estado, cuerpo } = await pedir(colecciones, '/api/colecciones')
    expect(estado).toBe(200)
    expect(cuerpo.map((c) => c.slug)).toEqual([
      'coleccion-dorado',
      'duo-dorado',
      'esencia-dorada',
      'naturaleza',
      'brillo-sutil',
      'piezas-esenciales',
      'complementos',
    ])
  })
})

describe('GET /api/materiales', () => {
  it('devuelve los 8 materiales en orden alfabético, con su ficha', async () => {
    const { cuerpo } = await pedir(materiales, '/api/materiales')
    expect(cuerpo).toHaveLength(8)
    expect(cuerpo[0].nombre).toBe('Acero blanco')
    expect(Object.keys(cuerpo[0]).sort()).toEqual(
      ['id', 'nombre', 'durabilidad', 'color', 'resistenciaAgua', 'idealPara', 'cuidados'].sort(),
    )
  })
})

describe('GET /api/configuracion', () => {
  it('devuelve solo los datos públicos de la tienda', async () => {
    const { cuerpo } = await pedir(configuracion, '/api/configuracion')
    expect(cuerpo).toEqual({ whatsapp: '5492612508683', instagram: 'nacar_atelier_', textos: {} })
  })
})

describe('métodos', () => {
  it('los tres endpoints solo aceptan GET', async () => {
    for (const [handler, ruta] of [
      [colecciones, '/api/colecciones'],
      [materiales, '/api/materiales'],
      [configuracion, '/api/configuracion'],
    ]) {
      const { estado } = await pedir(handler, ruta, { method: 'PUT' })
      expect(estado, ruta).toBe(405)
    }
  })
})
