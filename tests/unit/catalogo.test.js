/*
 * tests/unit/catalogo.test.js
 *
 * Armado de los productos públicos (_lib/catalogo.js), con foco en que no se
 * filtren datos privados.
 */
import { describe, it, expect } from 'vitest'
import { ObjectId } from 'mongodb'
import { productoPublico, productoDetalle } from '../../netlify/functions/_lib/catalogo.js'

const AHORA = new Date('2026-12-16T12:00:00Z')
const material = {
  _id: new ObjectId(),
  nombre: 'Acero blanco',
  durabilidad: 'Muy alta.',
  color: 'Plateado brillante.',
  resistenciaAgua: 'Muy alta.',
  idealPara: 'Uso diario.',
  cuidados: 'Paño seco.',
  waterproofPorDefecto: true,
}
const referencias = {
  materiales: new Map([[String(material._id), material]]),
  colecciones: new Map(),
}

/** Un documento de producto como está en la base, con campos privados. */
const documento = {
  _id: new ObjectId(),
  slug: 'aritos-de-acero-blanco',
  nombre: 'Aritos de acero blanco',
  frase: 'Para todos los días',
  descripcion: 'Aritos pequeños.',
  categoria: 'aros',
  materialId: material._id,
  coleccionId: null,
  precio: 8000,
  descuento: { porcentaje: 10, hasta: null },
  stock: 7,
  modoDisponibilidad: 'automatico',
  estado: 'publicado',
  waterproof: true,
  destacado: true,
  ordenDestacado: 1,
  fotos: [
    {
      publicId: 'nacar-atelier/productos/b',
      url: 'https://x/b.jpg',
      ancho: 800,
      alto: 800,
      orden: 1,
    },
    {
      publicId: 'nacar-atelier/productos/a',
      url: 'https://x/a.jpg',
      ancho: 800,
      alto: 600,
      orden: 0,
    },
  ],
  publicadoEn: new Date('2026-01-01'),
  creadoEn: new Date('2026-01-01'),
  actualizadoEn: new Date('2026-01-02'),
}

describe('productoPublico', () => {
  const publico = productoPublico(documento, referencias, 2, AHORA)

  it('solo devuelve los campos de la lista blanca', () => {
    expect(Object.keys(publico).sort()).toEqual(
      [
        'id',
        'slug',
        'nombre',
        'frase',
        'categoria',
        'material',
        'coleccion',
        'precio',
        'precioFinal',
        'descuento',
        'disponibilidad',
        'etiquetas',
        'waterproof',
        'fotos',
      ].sort(),
    )
  })

  it('nunca expone stock, estado, public_id ni fechas internas', () => {
    const texto = JSON.stringify(publico)
    for (const privado of ['stock', 'estado', 'publicId', 'creadoEn', 'ordenDestacado']) {
      expect(texto).not.toContain(privado)
    }
  })

  it('ordena las fotos según su campo orden', () => {
    expect(publico.fotos.map((f) => f.url)).toEqual(['https://x/a.jpg', 'https://x/b.jpg'])
  })

  it('calcula precio final, disponibilidad y etiquetas', () => {
    expect(publico.precioFinal).toBe(7200)
    expect(publico.descuento).toEqual({ porcentaje: 10, hasta: null })
    expect(publico.disponibilidad).toBe('disponible')
    expect(publico.etiquetas).toEqual(['oferta', 'waterproof'])
  })
})

describe('productoDetalle', () => {
  it('suma la descripción y la ficha completa del material', () => {
    const detalle = productoDetalle(documento, referencias, 2, AHORA)
    expect(detalle.descripcion).toBe('Aritos pequeños.')
    expect(detalle.material).toMatchObject({ nombre: 'Acero blanco', cuidados: 'Paño seco.' })
    // waterproofPorDefecto es un dato interno del panel.
    expect(detalle.material).not.toHaveProperty('waterproofPorDefecto')
  })
})
