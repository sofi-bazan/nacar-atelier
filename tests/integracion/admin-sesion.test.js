/*
 * tests/integracion/admin-sesion.test.js
 *
 * Sesión, logout y cambio de contraseña: GET /api/admin-sesion,
 * POST /api/admin-logout y POST /api/admin-password.
 */
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import login from '../../netlify/functions/admin-login.js'
import sesionHandler from '../../netlify/functions/admin-sesion.js'
import logout from '../../netlify/functions/admin-logout.js'
import cambiarPassword from '../../netlify/functions/admin-password.js'
import { crearAdmin } from '../../scripts/lib/admins.js'
import { iniciarBase, detenerBase, pedirPanel } from './ayudantes/base-de-prueba.js'

const USUARIO = 'duena'
const PASSWORD = 'nacar-contraseña-1'
let db
let cookie

beforeAll(async () => {
  db = await iniciarBase()
})

// Cada test empieza con una cuenta nueva y una sesión abierta.
beforeEach(async () => {
  await db.collection('intentosLogin').deleteMany({})
  await crearAdmin(db, { usuario: USUARIO, password: PASSWORD, reemplazar: true })
  cookie = (
    await pedirPanel(login, '/api/admin-login', {
      cuerpo: { usuario: USUARIO, password: PASSWORD },
    })
  ).cookie
})

afterAll(detenerBase)

/** Pide el estado de la sesión. */
const verSesion = (opciones) =>
  pedirPanel(sesionHandler, '/api/admin-sesion', { metodo: 'GET', ...opciones })

describe('GET /api/admin-sesion', () => {
  it('con la cookie y desde el panel, devuelve el usuario', async () => {
    const { estado, cuerpo } = await verSesion({ cookie })
    expect(estado).toBe(200)
    expect(cuerpo).toEqual({ usuario: USUARIO })
  })

  it('sin cookie da 401', async () => {
    expect((await verSesion()).estado).toBe(401)
  })

  it('con un token alterado da 401 y borra la cookie', async () => {
    const alterada = cookie.slice(0, -3) + 'xyz'
    const { estado, setCookie } = await verSesion({ cookie: alterada })
    expect(estado).toBe(401)
    expect(setCookie).toContain('Max-Age=0')
  })

  it('CSRF: sin X-Requested-With da 403, aunque la cookie sea válida', async () => {
    expect((await verSesion({ cookie, sinCsrf: true })).estado).toBe(403)
  })

  it('CSRF: desde otro sitio da 403, aunque la cookie sea válida', async () => {
    expect((await verSesion({ cookie, origen: 'https://sitio-malo.com' })).estado).toBe(403)
  })

  it('si se borra la cuenta, la sesión deja de valer', async () => {
    await db.collection('admins').deleteMany({})
    expect((await verSesion({ cookie })).estado).toBe(401)
  })
})

describe('POST /api/admin-logout', () => {
  it('borra la cookie', async () => {
    const { estado, setCookie } = await pedirPanel(logout, '/api/admin-logout', { cookie })
    expect(estado).toBe(200)
    expect(setCookie).toMatch(/^nacar_sesion=;.*Max-Age=0/)
  })

  it('solo acepta POST', async () => {
    expect((await pedirPanel(logout, '/api/admin-logout', { metodo: 'GET' })).estado).toBe(405)
  })
})

describe('POST /api/admin-password', () => {
  /** Pide el cambio de contraseña. */
  const cambiar = (cuerpo, opciones) =>
    pedirPanel(cambiarPassword, '/api/admin-password', { cuerpo, cookie, ...opciones })

  it('sin sesión da 401', async () => {
    const { estado } = await cambiar(
      { actual: PASSWORD, nueva: 'otra-contraseña-1' },
      { cookie: null },
    )
    expect(estado).toBe(401)
  })

  it('con la contraseña actual incorrecta da 400', async () => {
    const { estado, cuerpo } = await cambiar({ actual: 'no-es-esta', nueva: 'otra-contraseña-1' })
    expect(estado).toBe(400)
    expect(cuerpo.error).toMatch(/actual/)
  })

  it('rechaza una contraseña nueva corta o igual a la actual', async () => {
    expect((await cambiar({ actual: PASSWORD, nueva: 'corta' })).estado).toBe(400)
    expect((await cambiar({ actual: PASSWORD, nueva: PASSWORD })).estado).toBe(400)
  })

  it('cambia la contraseña, cierra las otras sesiones y mantiene esta', async () => {
    const NUEVA = 'contraseña-nueva-2026'
    const { estado, cookie: cookieNueva } = await cambiar({ actual: PASSWORD, nueva: NUEVA })
    expect(estado).toBe(200)

    // La sesión vieja (por ejemplo, en otro dispositivo) ya no sirve...
    expect((await verSesion({ cookie })).estado).toBe(401)
    // ...y la nueva sí.
    expect((await verSesion({ cookie: cookieNueva })).estado).toBe(200)

    // Con la contraseña vieja ya no se entra; con la nueva, sí.
    const conVieja = await pedirPanel(login, '/api/admin-login', {
      cuerpo: { usuario: USUARIO, password: PASSWORD },
    })
    const conNueva = await pedirPanel(login, '/api/admin-login', {
      cuerpo: { usuario: USUARIO, password: NUEVA },
    })
    expect(conVieja.estado).toBe(401)
    expect(conNueva.estado).toBe(200)
  })

  it('después de 5 contraseñas actuales incorrectas, se bloquea (429)', async () => {
    for (let i = 0; i < 5; i++) await cambiar({ actual: `mal-${i}`, nueva: 'otra-contraseña-1' })
    expect((await cambiar({ actual: PASSWORD, nueva: 'otra-contraseña-1' })).estado).toBe(429)
  })
})

describe('CHECKLIST: endpoints admin-* sin cookie', () => {
  it('todos los que necesitan sesión dan 401', async () => {
    const casos = [
      [sesionHandler, '/api/admin-sesion', 'GET'],
      [cambiarPassword, '/api/admin-password', 'POST'],
    ]
    for (const [handler, ruta, metodo] of casos) {
      const { estado } = await pedirPanel(handler, ruta, {
        metodo,
        cuerpo: metodo === 'POST' ? {} : undefined,
      })
      expect(estado, ruta).toBe(401)
    }
  })
})
