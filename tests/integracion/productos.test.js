/*
 * tests/integracion/productos.test.js
 *
 * GET /api/productos contra un MongoDB real (en memoria) con los datos de
 * prueba: filtros, búsqueda, orden, destacados, borradores y seguridad.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import handler from '../../netlify/functions/productos.js'
import { iniciarBase, detenerBase, cargarDatos, pedir } from './ayudantes/base-de-prueba.js'

let db

beforeAll(async () => {
  db = await iniciarBase()
  await cargarDatos(db)
})

afterAll(detenerBase)

/** Busca un producto de la respuesta por nombre. */
const porNombre = (lista, nombre) => lista.find((p) => p.nombre === nombre)

describe('GET /api/productos', () => {
  it('devuelve los 29 productos publicados (el borrador no aparece)', async () => {
    const { estado, cuerpo } = await pedir(handler, '/api/productos')
    expect(estado).toBe(200)
    expect(cuerpo).toHaveLength(29)
    expect(porNombre(cuerpo, 'Pulsera doble de acero dorado')).toBeUndefined()
  })

  it('nunca expone stock ni estado', async () => {
    const { cuerpo } = await pedir(handler, '/api/productos')
    for (const producto of cuerpo) {
      expect(producto).not.toHaveProperty('stock')
      expect(producto).not.toHaveProperty('estado')
    }
  })

  it('filtra por categoría', async () => {
    const { cuerpo } = await pedir(handler, '/api/productos?categoria=aros')
    expect(cuerpo.length).toBeGreaterThan(0)
    expect(cuerpo.every((p) => p.categoria === 'aros')).toBe(true)
  })

  it('filtra por material', async () => {
    const material = await db.collection('materiales').findOne({ nombre: 'Acero blanco' })
    const { cuerpo } = await pedir(handler, `/api/productos?material=${material._id}`)
    expect(cuerpo.length).toBe(5)
    expect(cuerpo.every((p) => p.material.nombre === 'Acero blanco')).toBe(true)
    // Acero blanco es waterproof por defecto.
    expect(cuerpo.every((p) => p.waterproof)).toBe(true)
  })

  it('filtra por colección usando su slug', async () => {
    const { cuerpo } = await pedir(handler, '/api/productos?coleccion=naturaleza')
    expect(cuerpo.map((p) => p.nombre)).toEqual(['Collar de acero dorado con dije de mariquita'])
  })

  it('una colección que no existe devuelve una lista vacía', async () => {
    const { estado, cuerpo } = await pedir(handler, '/api/productos?coleccion=no-existe')
    expect(estado).toBe(200)
    expect(cuerpo).toEqual([])
  })

  it('busca con singulares y plurales y sin importar las tildes', async () => {
    const { cuerpo: plural } = await pedir(handler, '/api/productos?q=collares')
    expect(plural.map((p) => p.nombre)).toContain('Collar de ágata natural')
    expect(plural.every((p) => p.categoria === 'collares')).toBe(true)

    const { cuerpo: singular } = await pedir(handler, '/api/productos?q=flor')
    expect(singular.map((p) => p.nombre)).toContain('Pulsera de acero dorado con dijes de flores')

    const { cuerpo: sinTilde } = await pedir(handler, '/api/productos?q=agata')
    expect(sinTilde.map((p) => p.nombre)).toContain('Collar de ágata natural')
  })

  it('ordena la búsqueda por relevancia', async () => {
    // "Collar de piedras naturales" tiene las dos palabras: va antes que los
    // que solo tienen una.
    const { cuerpo } = await pedir(handler, '/api/productos?q=collar%20piedras')
    expect(cuerpo[0].nombre).toBe('Collar de piedras naturales')
  })

  it('una búsqueda con solo palabras vacías devuelve una lista vacía', async () => {
    const { estado, cuerpo } = await pedir(handler, '/api/productos?q=de%20la')
    expect(estado).toBe(200)
    expect(cuerpo).toEqual([])
  })

  it('ordena por precio final (con descuento)', async () => {
    const { cuerpo } = await pedir(handler, '/api/productos?orden=precio-asc')
    // Los que no están agotados, ordenados por precio (los agotados van al
    // final y se prueban en otro test).
    const precios = cuerpo.filter((p) => p.disponibilidad !== 'agotado').map((p) => p.precioFinal)
    expect(precios).toEqual([...precios].sort((a, b) => a - b))

    const { cuerpo: desc } = await pedir(handler, '/api/productos?orden=precio-desc')
    expect(desc[0].precioFinal).toBe(45000)
  })

  it('destacados: solo los marcados, en el orden elegido', async () => {
    const { cuerpo } = await pedir(handler, '/api/productos?destacados=1')
    expect(cuerpo.map((p) => p.nombre)).toEqual([
      'Cadena doble de acero dorado con estrella de cubic',
      'Cadena laminada en oro con dije cubic de girasol',
      'Collar de acero dorado con dije de mariquita',
    ])
  })

  it('aplica los descuentos vigentes y no los vencidos', async () => {
    const { cuerpo } = await pedir(handler, '/api/productos')

    const conOferta = porNombre(cuerpo, 'Cadena laminada en oro con dije de dona')
    expect(conOferta.precio).toBe(22000)
    expect(conOferta.precioFinal).toBe(17600)
    expect(conOferta.descuento.porcentaje).toBe(20)
    expect(conOferta.etiquetas).toContain('oferta')

    const vencido = porNombre(cuerpo, 'Aritos de acero dorado')
    expect(vencido.precioFinal).toBe(vencido.precio)
    expect(vencido.descuento).toBeNull()
  })

  it('calcula la disponibilidad desde el stock y el modo', async () => {
    const { cuerpo } = await pedir(handler, '/api/productos')
    expect(porNombre(cuerpo, 'Collar de piedras naturales').disponibilidad).toBe('consultar')
    // El 4.º producto del JSON tiene stock 0.
    expect(porNombre(cuerpo, 'Cadena laminada en oro con dije de cubic').disponibilidad).toBe(
      'agotado',
    )
    const estados = new Set(cuerpo.map((p) => p.disponibilidad))
    expect(estados).toEqual(new Set(['disponible', 'ultimas', 'agotado', 'consultar']))
  })

  it('los agotados van siempre al final, en cualquier orden', async () => {
    for (const ruta of [
      '/api/productos',
      '/api/productos?orden=precio-asc',
      '/api/productos?orden=precio-desc',
      '/api/productos?q=cadena',
    ]) {
      const { cuerpo } = await pedir(handler, ruta)
      const disponibilidades = cuerpo.map((p) => p.disponibilidad)
      const primerAgotado = disponibilidades.indexOf('agotado')
      expect(primerAgotado, ruta).toBeGreaterThan(-1)
      // Desde el primer agotado hasta el final, son todos agotados.
      expect(
        disponibilidades.slice(primerAgotado).every((d) => d === 'agotado'),
        ruta,
      ).toBe(true)
    }
  })

  it('rechaza filtros inválidos con 400', async () => {
    for (const ruta of [
      '/api/productos?categoria=relojes',
      '/api/productos?material=aaaaaaaaaaaa',
      '/api/productos?orden=al-azar',
      `/api/productos?q=${'x'.repeat(61)}`,
    ]) {
      const { estado, cuerpo } = await pedir(handler, ruta)
      expect(estado, ruta).toBe(400)
      expect(cuerpo).toHaveProperty('error')
    }
  })

  it('un intento de inyección en la URL no filtra nada raro', async () => {
    // categoria[$ne]=x no es la clave "categoria": se ignora y se devuelve
    // el catálogo normal, sin borradores.
    const { estado, cuerpo } = await pedir(handler, '/api/productos?categoria[$ne]=aros')
    expect(estado).toBe(200)
    expect(cuerpo).toHaveLength(29)
  })

  it('solo acepta GET', async () => {
    const { estado } = await pedir(handler, '/api/productos', { method: 'POST' })
    expect(estado).toBe(405)
  })
})
