/*
 * tests/integracion/base-de-datos.test.js
 *
 * Validadores $jsonSchema e índices (scripts/lib/), y el script de datos de
 * prueba. Prueba que la BASE rechaza datos mal formados aunque alguien se
 * saltee la API.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { ObjectId } from 'mongodb'
import { iniciarBase, detenerBase, cargarDatos } from './ayudantes/base-de-prueba.js'
import { prepararBase } from '../../scripts/lib/preparar-base.js'

let db
let materialId

beforeAll(async () => {
  db = await iniciarBase()
  await cargarDatos(db)
  materialId = (await db.collection('materiales').findOne())._id
})

afterAll(detenerBase)

/** Un producto válido; cada test le cambia algo para romperlo. */
function productoValido(cambios = {}) {
  const ahora = new Date()
  return {
    slug: `prueba-${new ObjectId()}`,
    nombre: 'Producto de prueba',
    categoria: 'aros',
    materialId,
    precio: 10000,
    stock: 3,
    modoDisponibilidad: 'automatico',
    estado: 'borrador',
    waterproof: false,
    destacado: false,
    fotos: [],
    creadoEn: ahora,
    actualizadoEn: ahora,
    ...cambios,
  }
}

/** Intenta insertar y devuelve el error de Mongo (o null si entró). */
async function insertar(doc) {
  try {
    await db.collection('productos').insertOne(doc)
    return null
  } catch (error) {
    return error
  }
}

describe('validador de productos', () => {
  it('acepta un producto válido', async () => {
    expect(await insertar(productoValido())).toBeNull()
  })

  it('rechaza datos mal formados (código 121 = falló la validación)', async () => {
    const casos = {
      'precio en texto': { precio: '10000' },
      'precio con decimales': { precio: 99.5 },
      'stock negativo': { stock: -1 },
      'categoría inventada': { categoria: 'relojes' },
      'estado inventado': { estado: 'eliminado' },
      'campo que no existe': { esAdmin: true },
      'descuento de 95 %': { descuento: { porcentaje: 95, hasta: null } },
      'más de 5 fotos': {
        fotos: Array.from({ length: 6 }, (_, i) => ({
          publicId: `p${i}`,
          url: 'https://x/y.jpg',
          ancho: 1,
          alto: 1,
          orden: i,
        })),
      },
      'slug con mayúsculas': { slug: 'Producto-Prueba' },
    }
    for (const [caso, cambios] of Object.entries(casos)) {
      const error = await insertar(productoValido(cambios))
      expect(error?.code, caso).toBe(121)
    }
  })

  it('rechaza un producto sin campos obligatorios', async () => {
    const sinPrecio = productoValido()
    delete sinPrecio.precio
    expect((await insertar(sinPrecio))?.code).toBe(121)
  })
})

describe('índices', () => {
  it('no permite dos productos con el mismo slug (código 11000 = duplicado)', async () => {
    const error = await insertar(productoValido({ slug: 'collar-de-agata-natural' }))
    expect(error?.code).toBe(11000)
  })

  it('crea los índices de la especificación', async () => {
    const nombres = (await db.collection('productos').indexes()).map((i) => i.name)
    expect(nombres).toEqual(
      expect.arrayContaining(['slug_unico', 'estado_categoria', 'destacados', 'busqueda']),
    )
  })
})

describe('preparación y datos de prueba', () => {
  it('si cambió la definición de un índice, lo vuelve a crear', async () => {
    // Simula una base vieja con el índice de búsqueda en "spanish".
    const productos = db.collection('productos')
    await productos.dropIndex('busqueda')
    await productos.createIndex(
      { nombre: 'text', descripcion: 'text' },
      { name: 'busqueda', default_language: 'spanish' },
    )
    await prepararBase(db)
    const indice = (await productos.indexes()).find((i) => i.name === 'busqueda')
    expect(indice.default_language).toBe('none')
  })

  it('se pueden correr dos veces sin duplicar nada', async () => {
    await prepararBase(db)
    const resumen = await cargarDatos(db)
    // 30 del JSON + el producto válido insertado en el test anterior.
    expect(resumen).toEqual({ materiales: 8, colecciones: 7, productos: 31 })
  })

  it('el número de WhatsApp de la configuración tiene formato internacional', async () => {
    const error = await db
      .collection('configuracion')
      .updateOne({ _id: 'tienda' }, { $set: { whatsapp: '261 250-8683' } })
      .catch((e) => e)
    expect(error.code).toBe(121)
  })
})
