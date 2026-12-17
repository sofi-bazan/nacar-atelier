/*
 * tests/integracion/admin-productos.test.js
 *
 * /api/admin-productos: listar, crear, editar, publicar, destacados y
 * eliminar. El borrado de fotos en Cloudinary se reemplaza por una función
 * falsa (vi.mock) para poder simular que funciona o que falla.
 */
import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest'
import { ObjectId } from 'mongodb'
import handler from '../../netlify/functions/admin-productos.js'
import productosPublicos from '../../netlify/functions/productos.js'
import { borrarFotosDeCloudinary } from '../../netlify/functions/_lib/fotos.js'
import {
  iniciarBase,
  detenerBase,
  cargarDatos,
  pedirPanel,
  pedir,
  sesionDePrueba,
} from './ayudantes/base-de-prueba.js'

// Se reemplaza SOLO borrarFotosDeCloudinary; el resto del módulo (por ejemplo
// FOTO_DEMO, que usan los datos de prueba) queda el real. importOriginal()
// trae el módulo verdadero.
vi.mock('../../netlify/functions/_lib/fotos.js', async (importOriginal) => ({
  ...(await importOriginal()),
  borrarFotosDeCloudinary: vi.fn(),
}))

let db
let cookie
let aceroBlanco

beforeAll(async () => {
  db = await iniciarBase()
  cookie = await sesionDePrueba(db)
})

// Cada test empieza con los datos de prueba recién cargados.
beforeEach(async () => {
  await db.collection('productos').deleteMany({})
  await cargarDatos(db)
  aceroBlanco = await db.collection('materiales').findOne({ nombre: 'Acero blanco' })
  borrarFotosDeCloudinary.mockReset().mockResolvedValue(undefined)
})

afterAll(detenerBase)

/** Llama al endpoint con sesión. */
const llamar = (metodo, ruta, cuerpo) => pedirPanel(handler, ruta, { metodo, cuerpo, cookie })

/** Busca un producto por nombre en la base. */
const buscar = (nombre) => db.collection('productos').findOne({ nombre })

/** Le pone una foto a un producto, directo en la base (la subida llega en la etapa 6). */
async function ponerFoto(id) {
  await db.collection('productos').updateOne(
    { _id: id },
    {
      $set: {
        fotos: [
          {
            publicId: 'nacar-atelier/productos/prueba',
            url: 'https://res.cloudinary.com/demo/prueba.jpg',
            ancho: 800,
            alto: 800,
            orden: 0,
          },
        ],
      },
    },
  )
}

/** Un producto nuevo válido, con los campos obligatorios. */
const nuevo = (cambios = {}) => ({
  nombre: 'Anillo de prueba',
  categoria: 'anillos',
  materialId: String(aceroBlanco._id),
  precio: 9000,
  ...cambios,
})

describe('GET', () => {
  it('lista todos, incluidos los borradores, con stock y estado', async () => {
    const { estado, cuerpo } = await llamar('GET', '/api/admin-productos')
    expect(estado).toBe(200)
    expect(cuerpo.productos).toHaveLength(30)
    expect(cuerpo.productos.some((p) => p.estado === 'borrador')).toBe(true)
    expect(cuerpo.productos[0]).toHaveProperty('stock')
  })

  it('resume los productos agotados y con stock bajo (solo los publicados)', async () => {
    const { cuerpo } = await llamar('GET', '/api/admin-productos')
    const publicados = cuerpo.productos.filter((p) => p.estado === 'publicado')
    expect(cuerpo.resumen).toEqual({
      agotados: publicados.filter((p) => p.stock === 0).length,
      stockBajo: publicados.filter((p) => p.stock > 0 && p.stock <= 2).length,
    })
    expect(cuerpo.resumen.agotados).toBeGreaterThan(0)
  })

  it('trae uno por id; 400 si el id es inválido y 404 si no existe', async () => {
    const doc = await buscar('Collar de ágata natural')
    expect((await llamar('GET', `/api/admin-productos?id=${doc._id}`)).cuerpo.nombre).toBe(
      'Collar de ágata natural',
    )
    expect((await llamar('GET', '/api/admin-productos?id=123')).estado).toBe(400)
    expect((await llamar('GET', `/api/admin-productos?id=${new ObjectId()}`)).estado).toBe(404)
  })
})

describe('POST (crear)', () => {
  it('crea un borrador con slug y los valores por defecto', async () => {
    const { estado, cuerpo } = await llamar('POST', '/api/admin-productos', nuevo())
    expect(estado).toBe(201)
    expect(cuerpo).toMatchObject({
      slug: 'anillo-de-prueba',
      estado: 'borrador',
      stock: 0,
      modoDisponibilidad: 'automatico',
      // Acero blanco es waterproof por defecto.
      waterproof: true,
      destacado: false,
      fotos: [],
    })
  })

  it('si el nombre ya existe, el slug lleva un número', async () => {
    await llamar('POST', '/api/admin-productos', nuevo())
    const { cuerpo } = await llamar('POST', '/api/admin-productos', nuevo())
    expect(cuerpo.slug).toBe('anillo-de-prueba-2')
  })

  it('no se puede crear publicado (todavía no tiene fotos)', async () => {
    const { estado, cuerpo } = await llamar(
      'POST',
      '/api/admin-productos',
      nuevo({ estado: 'publicado' }),
    )
    expect(estado).toBe(400)
    expect(cuerpo.error).toMatch(/foto/)
  })

  it('rechaza datos inválidos con 400', async () => {
    const casos = {
      'precio en texto': nuevo({ precio: '9000' }),
      'precio con decimales': nuevo({ precio: 9000.5 }),
      'categoría inventada': nuevo({ categoria: 'relojes' }),
      'material que no existe': nuevo({ materialId: String(new ObjectId()) }),
      'colección que no existe': nuevo({ coleccionId: String(new ObjectId()) }),
      'campo de más': nuevo({ stockReal: 5 }),
      'operador de Mongo': nuevo({ nombre: { $ne: null } }),
      'falta el precio': { nombre: 'Algo', categoria: 'aros', materialId: String(aceroBlanco._id) },
    }
    for (const [caso, cuerpo] of Object.entries(casos)) {
      expect((await llamar('POST', '/api/admin-productos', cuerpo)).estado, caso).toBe(400)
    }
  })

  it('CHECKLIST: <script> en el nombre se guarda como texto, sin tocar', async () => {
    const nombre = '<script>alert(1)</script>'
    const { estado, cuerpo } = await llamar('POST', '/api/admin-productos', nuevo({ nombre }))
    expect(estado).toBe(201)
    expect(cuerpo.nombre).toBe(nombre)
    expect(cuerpo.slug).toBe('script-alert-1-script')
  })
})

describe('PATCH (editar y publicar)', () => {
  it('edita campos sueltos', async () => {
    const doc = await buscar('Aros de nácar')
    const { estado, cuerpo } = await llamar('PATCH', `/api/admin-productos?id=${doc._id}`, {
      precio: 9500,
      frase: 'Para todos los días',
    })
    expect(estado).toBe(200)
    expect(cuerpo).toMatchObject({ precio: 9500, frase: 'Para todos los días' })
  })

  it('un cuerpo vacío da 400', async () => {
    const doc = await buscar('Aros de nácar')
    expect((await llamar('PATCH', `/api/admin-productos?id=${doc._id}`, {})).estado).toBe(400)
  })

  it('el slug sigue al nombre solo mientras nunca se publicó', async () => {
    const { cuerpo: borrador } = await llamar('POST', '/api/admin-productos', nuevo())
    const renombrado = await llamar('PATCH', `/api/admin-productos?id=${borrador.id}`, {
      nombre: 'Anillo renombrado',
    })
    expect(renombrado.cuerpo.slug).toBe('anillo-renombrado')

    // Uno ya publicado conserva su slug (su link pudo compartirse).
    const publicado = await buscar('Collar de ágata natural')
    const { cuerpo } = await llamar('PATCH', `/api/admin-productos?id=${publicado._id}`, {
      nombre: 'Collar de ágata natural, edición especial',
    })
    expect(cuerpo.slug).toBe('collar-de-agata-natural')
  })

  it('publicar exige al menos una foto', async () => {
    const { cuerpo: borrador } = await llamar('POST', '/api/admin-productos', nuevo())
    const ruta = `/api/admin-productos?id=${borrador.id}`
    expect((await llamar('PATCH', ruta, { estado: 'publicado' })).estado).toBe(400)

    await ponerFoto(new ObjectId(borrador.id))
    const { estado, cuerpo } = await llamar('PATCH', ruta, { estado: 'publicado' })
    expect(estado).toBe(200)
    expect(cuerpo.estado).toBe('publicado')
    expect(cuerpo.publicadoEn).not.toBeNull()
  })

  it('pasar a borrador lo saca de la tienda, y al volver conserva su fecha de publicación', async () => {
    const doc = await buscar('Collar de ágata natural')
    await ponerFoto(doc._id)
    const ruta = `/api/admin-productos?id=${doc._id}`

    await llamar('PATCH', ruta, { estado: 'borrador' })
    const tienda = (await pedir(productosPublicos, '/api/productos')).cuerpo
    expect(tienda.map((p) => p.nombre)).not.toContain('Collar de ágata natural')

    const { cuerpo } = await llamar('PATCH', ruta, { estado: 'publicado' })
    expect(new Date(cuerpo.publicadoEn).getTime()).toBe(doc.publicadoEn.getTime())
  })

  it('marcar como destacado lo pone al final; desmarcarlo le quita el orden', async () => {
    const doc = await buscar('Aros de nácar')
    const ruta = `/api/admin-productos?id=${doc._id}`
    const { cuerpo: marcado } = await llamar('PATCH', ruta, { destacado: true })
    // Los datos de prueba ya traen 3 destacados.
    expect(marcado.ordenDestacado).toBe(4)
    const { cuerpo: desmarcado } = await llamar('PATCH', ruta, { destacado: false })
    expect(desmarcado.ordenDestacado).toBeNull()
  })

  it('404 si el producto no existe', async () => {
    const { estado } = await llamar('PATCH', `/api/admin-productos?id=${new ObjectId()}`, {
      precio: 1000,
    })
    expect(estado).toBe(404)
  })
})

describe('PUT (destacados)', () => {
  it('define exactamente cuáles son los destacados y su orden', async () => {
    const a = await buscar('Aros de nácar')
    const b = await buscar('Collar de ágata natural')
    const { estado, cuerpo } = await llamar('PUT', '/api/admin-productos', {
      destacados: [String(b._id), String(a._id)],
    })
    expect(estado).toBe(200)
    expect(cuerpo.map((p) => [p.nombre, p.ordenDestacado])).toEqual([
      ['Collar de ágata natural', 1],
      ['Aros de nácar', 2],
    ])
    // Los que estaban destacados antes ya no lo están.
    expect(await db.collection('productos').countDocuments({ destacado: true })).toBe(2)
  })

  it('rechaza ids repetidos o que no existen', async () => {
    const a = await buscar('Aros de nácar')
    expect(
      (await llamar('PUT', '/api/admin-productos', { destacados: [String(a._id), String(a._id)] }))
        .estado,
    ).toBe(400)
    expect(
      (await llamar('PUT', '/api/admin-productos', { destacados: [String(new ObjectId())] }))
        .estado,
    ).toBe(400)
  })
})

describe('DELETE (eliminar)', () => {
  it('elimina un producto de prueba (con la foto de muestra)', async () => {
    const doc = await buscar('Aros de nácar')
    const { estado } = await llamar('DELETE', `/api/admin-productos?id=${doc._id}`)
    expect(estado).toBe(200)
    expect(await buscar('Aros de nácar')).toBeNull()
  })

  it('borra primero las fotos de Cloudinary y después el producto', async () => {
    const doc = await buscar('Aros de nácar')
    await ponerFoto(doc._id)
    await llamar('DELETE', `/api/admin-productos?id=${doc._id}`)
    expect(borrarFotosDeCloudinary).toHaveBeenCalledWith(['nacar-atelier/productos/prueba'])
    expect(await buscar('Aros de nácar')).toBeNull()
  })

  it('si Cloudinary falla, el producto NO se borra', async () => {
    const doc = await buscar('Aros de nácar')
    await ponerFoto(doc._id)
    borrarFotosDeCloudinary.mockRejectedValueOnce(new Error('Cloudinary caído'))
    const espia = vi.spyOn(console, 'error').mockImplementation(() => {})

    const { estado, cuerpo } = await llamar('DELETE', `/api/admin-productos?id=${doc._id}`)
    expect(estado).toBe(500)
    expect(cuerpo.error).toMatch(/no se eliminó/)
    expect(await buscar('Aros de nácar')).not.toBeNull()
    espia.mockRestore()
  })

  it('404 si no existe', async () => {
    expect((await llamar('DELETE', `/api/admin-productos?id=${new ObjectId()}`)).estado).toBe(404)
  })
})

describe('métodos', () => {
  it('un método que no maneja da 405', async () => {
    expect((await llamar('OPTIONS', '/api/admin-productos')).estado).toBe(405)
  })
})
