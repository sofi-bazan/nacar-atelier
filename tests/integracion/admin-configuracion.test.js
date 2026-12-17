/*
 * tests/integracion/admin-configuracion.test.js
 *
 * /api/admin-configuracion: datos de la tienda.
 */
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import configuracion from '../../netlify/functions/admin-configuracion.js'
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
  cookie = await sesionDePrueba(db)
})

beforeEach(async () => {
  await db.collection('configuracion').deleteMany({})
  await cargarDatos(db)
})

afterAll(detenerBase)

/** Cambia la configuración. */
const cambiar = (cuerpo) =>
  pedirPanel(configuracion, '/api/admin-configuracion', { metodo: 'PATCH', cuerpo, cookie })

describe('/api/admin-configuracion', () => {
  it('GET devuelve todo, incluido el umbral', async () => {
    const { cuerpo } = await pedirPanel(configuracion, '/api/admin-configuracion', {
      metodo: 'GET',
      cookie,
    })
    expect(cuerpo).toEqual({
      whatsapp: '5492612508683',
      instagram: 'nacar_atelier_',
      umbralUltimasUnidades: 2,
      textos: {},
    })
  })

  it('normaliza el WhatsApp como lo escriba la dueña', async () => {
    for (const escrito of ['261 250-8683', '+54 261 250 8683', '+54 9 261 250-8683']) {
      const { cuerpo } = await cambiar({ whatsapp: escrito })
      expect(cuerpo.whatsapp, escrito).toBe('5492612508683')
    }
  })

  it('rechaza un WhatsApp que no parece un número', async () => {
    expect((await cambiar({ whatsapp: '123' })).estado).toBe(400)
  })

  it('acepta Instagram con @ o con la URL', async () => {
    expect((await cambiar({ instagram: '@nacar_atelier_' })).cuerpo.instagram).toBe(
      'nacar_atelier_',
    )
    expect(
      (await cambiar({ instagram: 'https://www.instagram.com/nacar_atelier_/' })).cuerpo.instagram,
    ).toBe('nacar_atelier_')
    expect((await cambiar({ instagram: 'con espacios no' })).estado).toBe(400)
  })

  it('con umbral 0, la tienda deja de mostrar "Últimas unidades"', async () => {
    await cambiar({ umbralUltimasUnidades: 0 })
    const tienda = (await pedir(productosPublicos, '/api/productos')).cuerpo
    expect(tienda.some((p) => p.disponibilidad === 'ultimas')).toBe(false)
  })

  it('los textos se combinan: cambiar uno no borra los demás', async () => {
    await cambiar({ textos: { nosotras: 'Somos dos hermanas.' } })
    const { cuerpo } = await cambiar({ textos: { envios: 'A todo el país.' } })
    expect(cuerpo.textos).toEqual({ nosotras: 'Somos dos hermanas.', envios: 'A todo el país.' })
  })

  it('crea la configuración si todavía no existe', async () => {
    await db.collection('configuracion').deleteMany({})
    const { estado, cuerpo } = await cambiar({ instagram: 'nacar_atelier_' })
    expect(estado).toBe(200)
    expect(cuerpo).toEqual({
      whatsapp: '',
      instagram: 'nacar_atelier_',
      umbralUltimasUnidades: 2,
      textos: {},
    })
  })

  it('rechaza cuerpos vacíos, campos de más y operadores en los textos', async () => {
    expect((await cambiar({})).estado).toBe(400)
    expect((await cambiar({ moneda: 'USD' })).estado).toBe(400)
    expect((await cambiar({ textos: { $where: 'x' } })).estado).toBe(400)
    expect((await cambiar({ umbralUltimasUnidades: 50 })).estado).toBe(400)
  })
})
