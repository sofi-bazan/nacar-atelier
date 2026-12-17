/*
 * tests/integracion/respaldo.test.js
 *
 * Respaldo y restauración (scripts/lib/respaldo.js): lo que se exporta vuelve
 * igual (con sus tipos de MongoDB) y restaurar nunca pisa datos.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import {
  iniciarBase,
  detenerBase,
  cargarDatos,
  sesionDePrueba,
} from './ayudantes/base-de-prueba.js'
import { exportar, importar, COLECCIONES_RESPALDADAS } from '../../scripts/lib/respaldo.js'

let db

beforeAll(async () => {
  db = await iniciarBase()
  await cargarDatos(db)
  await sesionDePrueba(db) // crea la cuenta de administradora
})

afterAll(detenerBase)

describe('respaldo', () => {
  it('exporta todo y, en una base vacía, lo restaura idéntico (con sus tipos)', async () => {
    const original = await db.collection('productos').findOne({ nombre: 'Collar de ágata natural' })
    const respaldo = await exportar(db)

    // Simula haber perdido la base.
    for (const nombre of COLECCIONES_RESPALDADAS) await db.collection(nombre).deleteMany({})

    const resultado = await importar(db, respaldo)
    expect(resultado).toMatchObject({
      productos: 30,
      materiales: 8,
      colecciones: 7,
      configuracion: 1,
      admins: 1,
    })

    const restaurado = await db
      .collection('productos')
      .findOne({ nombre: 'Collar de ágata natural' })
    expect(restaurado).toEqual(original)
    // Los tipos de MongoDB se conservan: ObjectId y fechas, no texto.
    expect(restaurado._id.constructor.name).toBe('ObjectId')
    expect(restaurado.creadoEn).toBeInstanceOf(Date)
  })

  it('el respaldo tiene el hash de la contraseña, nunca la contraseña', async () => {
    const { admins } = await exportar(db)
    expect(admins).toMatch(/\$2b\$12\$/)
    expect(admins).not.toContain('contraseña-de-prueba-1')
  })

  it('no restaura sobre una base con datos (no pisa nada)', async () => {
    const respaldo = await exportar(db)
    await expect(importar(db, respaldo)).rejects.toThrow(/no está vacía/)
    // Siguen siendo 30, no 60.
    expect(await db.collection('productos').countDocuments()).toBe(30)
  })
})
