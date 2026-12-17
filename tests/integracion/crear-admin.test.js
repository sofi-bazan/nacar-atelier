/*
 * tests/integracion/crear-admin.test.js
 *
 * Creación de la cuenta de administradora (scripts/lib/admins.js) y el
 * validador de la colección admins.
 */
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { crearAdmin } from '../../scripts/lib/admins.js'
import { iniciarBase, detenerBase } from './ayudantes/base-de-prueba.js'

let db

beforeAll(async () => {
  db = await iniciarBase()
})

beforeEach(() => db.collection('admins').deleteMany({}))

afterAll(detenerBase)

describe('crearAdmin', () => {
  it('guarda el hash (nunca la contraseña) y el usuario en minúsculas', async () => {
    await crearAdmin(db, { usuario: ' Duena ', password: 'una-contraseña-larga' })
    const admin = await db.collection('admins').findOne()
    expect(admin.usuario).toBe('duena')
    expect(admin.hashPassword).toMatch(/^\$2b\$12\$/)
    expect(JSON.stringify(admin)).not.toContain('una-contraseña-larga')
    expect(admin.versionSesion).toBe(0)
  })

  it('no crea una segunda cuenta sin --reemplazar', async () => {
    await crearAdmin(db, { usuario: 'duena', password: 'una-contraseña-larga' })
    await expect(
      crearAdmin(db, { usuario: 'otra', password: 'otra-contraseña-1' }),
    ).rejects.toThrow(/Ya existe/)
  })

  it('con reemplazar, deja una sola cuenta nueva', async () => {
    const vieja = await crearAdmin(db, { usuario: 'duena', password: 'una-contraseña-larga' })
    const nueva = await crearAdmin(db, {
      usuario: 'duena',
      password: 'otra-contraseña-1',
      reemplazar: true,
    })
    expect(await db.collection('admins').countDocuments()).toBe(1)
    expect(String(nueva._id)).not.toBe(String(vieja._id))
  })

  it('rechaza una contraseña corta o un usuario inválido', async () => {
    await expect(crearAdmin(db, { usuario: 'duena', password: 'corta' })).rejects.toThrow(
      /Contraseña/,
    )
    await expect(
      crearAdmin(db, { usuario: 'con espacio', password: 'una-contraseña-larga' }),
    ).rejects.toThrow(/Usuario/)
  })
})

describe('validador de admins', () => {
  it('la base rechaza una contraseña en texto plano (código 121)', async () => {
    const error = await db
      .collection('admins')
      .insertOne({
        usuario: 'duena',
        hashPassword: 'una-contraseña-en-texto-plano',
        versionSesion: 0,
        recuperacion: null,
        creadoEn: new Date(),
        actualizadoEn: new Date(),
      })
      .catch((e) => e)
    expect(error.code).toBe(121)
  })

  it('el usuario es único (código 11000)', async () => {
    await crearAdmin(db, { usuario: 'duena', password: 'una-contraseña-larga' })
    const { hashPassword } = await db.collection('admins').findOne()
    const error = await db
      .collection('admins')
      .insertOne({
        usuario: 'duena',
        hashPassword,
        versionSesion: 0,
        recuperacion: null,
        creadoEn: new Date(),
        actualizadoEn: new Date(),
      })
      .catch((e) => e)
    expect(error.code).toBe(11000)
  })
})
