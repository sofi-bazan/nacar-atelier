/*
 * tests/unit/respuestas.test.js
 *
 * Formato de las respuestas de la API (_lib/respuestas.js).
 */
import { describe, it, expect, vi } from 'vitest'
import {
  json,
  datosInvalidos,
  metodoNoPermitido,
  errorInterno,
} from '../../netlify/functions/_lib/respuestas.js'

describe('respuestas', () => {
  it('json responde con el código, el tipo JSON y sin caché', async () => {
    const r = json({ hola: 1 }, 201)
    expect(r.status).toBe(201)
    expect(r.headers.get('Content-Type')).toMatch(/application\/json/)
    expect(r.headers.get('Cache-Control')).toBe('no-store')
    expect(await r.json()).toEqual({ hola: 1 })
  })

  it('los errores tienen la forma { error }', async () => {
    const r = datosInvalidos('falta el nombre')
    expect(r.status).toBe(400)
    expect(await r.json()).toEqual({ error: 'falta el nombre' })
  })

  it('405 dice qué métodos se aceptan', () => {
    const r = metodoNoPermitido(['GET'])
    expect(r.status).toBe(405)
    expect(r.headers.get('Allow')).toBe('GET')
  })

  it('un error interno NO revela el detalle al navegador, pero lo registra', async () => {
    // Se "espía" console.error para comprobar que el detalle va al log
    // (y para que no ensucie la salida de los tests).
    const espia = vi.spyOn(console, 'error').mockImplementation(() => {})
    const r = errorInterno(new Error('MongoServerError: conexión a cluster0.abc rechazada'))

    expect(r.status).toBe(500)
    const cuerpo = await r.json()
    expect(JSON.stringify(cuerpo)).not.toMatch(/Mongo|cluster0/)
    expect(espia).toHaveBeenCalled()
    espia.mockRestore()
  })
})
