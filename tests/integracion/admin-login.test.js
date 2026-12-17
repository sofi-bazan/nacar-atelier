/*
 * tests/integracion/admin-login.test.js
 *
 * POST /api/admin-login: login correcto, errores, inyección NoSQL y límite
 * de intentos. Incluye los casos del checklist de seguridad de la
 * especificación.
 */
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import login from '../../netlify/functions/admin-login.js'
import { crearAdmin } from '../../scripts/lib/admins.js'
import { iniciarBase, detenerBase, pedirPanel, pedir } from './ayudantes/base-de-prueba.js'

const USUARIO = 'duena'
const PASSWORD = 'nacar-contraseña-1'
let db

beforeAll(async () => {
  db = await iniciarBase()
  await crearAdmin(db, { usuario: USUARIO, password: PASSWORD })
})

// Cada test empieza sin intentos fallidos anotados.
beforeEach(() => db.collection('intentosLogin').deleteMany({}))

afterAll(detenerBase)

/** Intenta loguearse. */
const loguear = (cuerpo, opciones) => pedirPanel(login, '/api/admin-login', { cuerpo, ...opciones })

describe('POST /api/admin-login', () => {
  it('con los datos correctos responde 200 y manda la cookie de sesión', async () => {
    const { estado, cuerpo, setCookie } = await loguear({ usuario: USUARIO, password: PASSWORD })
    expect(estado).toBe(200)
    expect(cuerpo).toEqual({ usuario: USUARIO })
    expect(setCookie).toMatch(/^nacar_sesion=[\w-]+\.[\w-]+\.[\w-]+;/)
    expect(setCookie).toContain('HttpOnly')
  })

  it('no distingue mayúsculas ni espacios en el usuario', async () => {
    const { estado } = await loguear({ usuario: '  Duena ', password: PASSWORD })
    expect(estado).toBe(200)
  })

  it('contraseña incorrecta y usuario inexistente dan el MISMO mensaje', async () => {
    const malaPassword = await loguear({ usuario: USUARIO, password: 'otra-cosa' })
    const sinUsuario = await loguear({ usuario: 'nadie', password: 'otra-cosa' })
    expect(malaPassword.estado).toBe(401)
    expect(sinUsuario.estado).toBe(401)
    expect(malaPassword.cuerpo).toEqual(sinUsuario.cuerpo)
    expect(malaPassword.setCookie).toBeNull()
  })

  it('CHECKLIST: {"usuario": {"$ne": null}} da 400', async () => {
    const { estado } = await loguear({ usuario: { $ne: null }, password: { $ne: null } })
    expect(estado).toBe(400)
  })

  it('rechaza pedidos mal formados con 400', async () => {
    const casos = [
      { cuerpo: 'esto no es json' },
      { cuerpo: '[1, 2]' },
      { cuerpo: { usuario: USUARIO } },
      { cuerpo: { usuario: USUARIO, password: PASSWORD, esAdmin: true } },
      // Un formulario HTML de otro sitio no puede mandar JSON:
      {
        cuerpo: { usuario: USUARIO, password: PASSWORD },
        encabezados: { 'Content-Type': 'text/plain' },
      },
    ]
    for (const caso of casos) {
      const { estado } = await loguear(caso.cuerpo, { encabezados: caso.encabezados })
      expect(estado, JSON.stringify(caso)).toBe(400)
    }
  })

  it('solo acepta POST', async () => {
    const { estado } = await pedir(login, '/api/admin-login')
    expect(estado).toBe(405)
  })

  it('CHECKLIST: seis intentos fallidos seguidos, el sexto da 429', async () => {
    for (let i = 1; i <= 5; i++) {
      const { estado } = await loguear({ usuario: USUARIO, password: `mal-${i}` })
      expect(estado, `intento ${i}`).toBe(401)
    }
    const sexto = await loguear({ usuario: USUARIO, password: 'mal-6' })
    expect(sexto.estado).toBe(429)
    expect(sexto.respuesta.headers.get('Retry-After')).toBe('900')

    // Bloqueada, ni la contraseña correcta entra desde esa IP...
    expect((await loguear({ usuario: USUARIO, password: PASSWORD })).estado).toBe(429)
    // ...pero desde otra IP, sí.
    expect(
      (await loguear({ usuario: USUARIO, password: PASSWORD }, { ip: '10.0.0.2' })).estado,
    ).toBe(200)
  })

  it('un login correcto borra los intentos fallidos anteriores', async () => {
    for (let i = 0; i < 4; i++) await loguear({ usuario: USUARIO, password: 'mal' })
    expect((await loguear({ usuario: USUARIO, password: PASSWORD })).estado).toBe(200)
    expect(await db.collection('intentosLogin').countDocuments()).toBe(0)
  })

  it('la respuesta nunca incluye el hash ni datos internos', async () => {
    const { cuerpo } = await loguear({ usuario: USUARIO, password: PASSWORD })
    expect(JSON.stringify(cuerpo)).not.toMatch(/hash|\$2b\$|versionSesion/)
  })
})
