/*
 * tests/integracion/admin-recuperar.test.js
 *
 * POST /api/admin-recuperar: pedir el mail y elegir la contraseña nueva.
 * El envío de mails se reemplaza por una función falsa (vi.mock), así los
 * tests no mandan mails de verdad y pueden ver qué link se habría enviado.
 */
import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest'
import recuperar from '../../netlify/functions/admin-recuperar.js'
import login from '../../netlify/functions/admin-login.js'
import sesionHandler from '../../netlify/functions/admin-sesion.js'
import { enviarMailRecuperacion } from '../../netlify/functions/_lib/mail.js'
import { sha256 } from '../../netlify/functions/_lib/auth.js'
import { crearAdmin } from '../../scripts/lib/admins.js'
import { iniciarBase, detenerBase, pedirPanel, ORIGEN } from './ayudantes/base-de-prueba.js'

// Reemplaza el módulo de mails entero por uno falso. Vitest "sube" esta
// línea al principio del archivo, antes de los imports.
vi.mock('../../netlify/functions/_lib/mail.js', () => ({ enviarMailRecuperacion: vi.fn() }))

const USUARIO = 'duena'
const PASSWORD = 'nacar-contraseña-1'
const NUEVA = 'contraseña-recuperada-1'
let db

beforeAll(async () => {
  db = await iniciarBase()
})

beforeEach(async () => {
  await db.collection('intentosLogin').deleteMany({})
  await crearAdmin(db, { usuario: USUARIO, password: PASSWORD, reemplazar: true })
  // Como el envío real, el falso devuelve una promesa.
  enviarMailRecuperacion.mockReset().mockResolvedValue(undefined)
})

afterAll(detenerBase)

/** Llama al endpoint (sin sesión: justamente, no se puede entrar). */
const recuperarCon = (cuerpo, opciones) =>
  pedirPanel(recuperar, '/api/admin-recuperar', { cuerpo, ...opciones })

/** Pide el mail y devuelve el token del link que se "envió". */
async function pedirToken() {
  const pendientes = []
  await recuperarCon({ accion: 'solicitar', usuario: USUARIO }, { pendientes })
  await Promise.all(pendientes)
  const enlace = enviarMailRecuperacion.mock.calls.at(-1)[0]
  return enlace.split('#token=')[1]
}

describe('solicitar', () => {
  it('manda un link con un token de un solo uso al mail de la marca', async () => {
    const pendientes = []
    const { estado } = await recuperarCon({ accion: 'solicitar', usuario: USUARIO }, { pendientes })
    expect(estado).toBe(200)
    // El mail se manda en segundo plano (context.waitUntil).
    expect(pendientes).toHaveLength(1)
    await Promise.all(pendientes)

    expect(enviarMailRecuperacion).toHaveBeenCalledTimes(1)
    const enlace = enviarMailRecuperacion.mock.calls[0][0]
    // El token va después de "#": el navegador no lo manda al servidor.
    expect(enlace).toMatch(new RegExp(`^${ORIGEN}/gestion/recuperar#token=[A-Za-z0-9_-]{43}$`))
  })

  it('en la base se guarda el HASH del token, no el token', async () => {
    const token = await pedirToken()
    const admin = await db.collection('admins').findOne({ usuario: USUARIO })
    expect(admin.recuperacion.tokenHash).toBe(sha256(token))
    expect(JSON.stringify(admin)).not.toContain(token)
  })

  it('responde lo mismo si el usuario no existe, y no manda nada', async () => {
    const existe = await recuperarCon({ accion: 'solicitar', usuario: USUARIO })
    const noExiste = await recuperarCon({ accion: 'solicitar', usuario: 'nadie' })
    expect(noExiste.estado).toBe(200)
    expect(noExiste.cuerpo).toEqual(existe.cuerpo)
    expect(enviarMailRecuperacion).toHaveBeenCalledTimes(1)
  })

  it('si falla el envío, igual responde 200 y lo anota en el log', async () => {
    enviarMailRecuperacion.mockRejectedValueOnce(new Error('Resend caído'))
    const espia = vi.spyOn(console, 'error').mockImplementation(() => {})
    const pendientes = []
    const { estado } = await recuperarCon({ accion: 'solicitar', usuario: USUARIO }, { pendientes })
    await Promise.all(pendientes)
    expect(estado).toBe(200)
    expect(espia).toHaveBeenCalled()
    espia.mockRestore()
  })

  it('si el envío falla antes de empezar (error sincrónico), igual responde 200', async () => {
    enviarMailRecuperacion.mockImplementationOnce(() => {
      throw new Error('Faltan variables de entorno de Resend')
    })
    const espia = vi.spyOn(console, 'error').mockImplementation(() => {})
    const pendientes = []
    const { estado } = await recuperarCon({ accion: 'solicitar', usuario: USUARIO }, { pendientes })
    await Promise.all(pendientes)
    expect(estado).toBe(200)
    expect(espia).toHaveBeenCalled()
    espia.mockRestore()
  })

  it('más de 3 pedidos en 15 minutos desde la misma IP dan 429', async () => {
    for (let i = 0; i < 3; i++) await recuperarCon({ accion: 'solicitar', usuario: 'nadie' })
    const cuarto = await recuperarCon({ accion: 'solicitar', usuario: USUARIO })
    expect(cuarto.estado).toBe(429)
  })
})

describe('restablecer', () => {
  it('con el token, cambia la contraseña y cierra las sesiones abiertas', async () => {
    const { cookie } = await pedirPanel(login, '/api/admin-login', {
      cuerpo: { usuario: USUARIO, password: PASSWORD },
    })
    const token = await pedirToken()

    const { estado } = await recuperarCon({ accion: 'restablecer', token, nueva: NUEVA })
    expect(estado).toBe(200)

    // La sesión que estaba abierta ya no sirve.
    const sesion = await pedirPanel(sesionHandler, '/api/admin-sesion', { metodo: 'GET', cookie })
    expect(sesion.estado).toBe(401)
    // Entra con la nueva, no con la vieja.
    const conNueva = await pedirPanel(login, '/api/admin-login', {
      cuerpo: { usuario: USUARIO, password: NUEVA },
    })
    const conVieja = await pedirPanel(login, '/api/admin-login', {
      cuerpo: { usuario: USUARIO, password: PASSWORD },
    })
    expect(conNueva.estado).toBe(200)
    expect(conVieja.estado).toBe(401)
  })

  it('el link sirve una sola vez', async () => {
    const token = await pedirToken()
    expect((await recuperarCon({ accion: 'restablecer', token, nueva: NUEVA })).estado).toBe(200)
    const otraVez = await recuperarCon({ accion: 'restablecer', token, nueva: 'otra-contraseña-9' })
    expect(otraVez.estado).toBe(400)
  })

  it('un link vencido no sirve', async () => {
    const token = await pedirToken()
    await db
      .collection('admins')
      .updateOne(
        { usuario: USUARIO },
        { $set: { 'recuperacion.vence': new Date(Date.now() - 1000) } },
      )
    expect((await recuperarCon({ accion: 'restablecer', token, nueva: NUEVA })).estado).toBe(400)
  })

  it('un pedido nuevo invalida el link anterior', async () => {
    const primero = await pedirToken()
    await pedirToken()
    expect(
      (await recuperarCon({ accion: 'restablecer', token: primero, nueva: NUEVA })).estado,
    ).toBe(400)
  })

  it('un token inventado o mal formado no sirve', async () => {
    const inventado = 'a'.repeat(43)
    expect(
      (await recuperarCon({ accion: 'restablecer', token: inventado, nueva: NUEVA })).estado,
    ).toBe(400)
    expect(
      (await recuperarCon({ accion: 'restablecer', token: 'corto', nueva: NUEVA })).estado,
    ).toBe(400)
  })

  it('exige que la contraseña nueva cumpla las reglas', async () => {
    const token = await pedirToken()
    expect((await recuperarCon({ accion: 'restablecer', token, nueva: 'corta' })).estado).toBe(400)
  })

  it('desbloquea la cuenta si había quedado bloqueada por intentos', async () => {
    for (let i = 0; i < 5; i++) {
      await pedirPanel(login, '/api/admin-login', { cuerpo: { usuario: USUARIO, password: 'mal' } })
    }
    const token = await pedirToken()
    await recuperarCon({ accion: 'restablecer', token, nueva: NUEVA })
    const { estado } = await pedirPanel(login, '/api/admin-login', {
      cuerpo: { usuario: USUARIO, password: NUEVA },
    })
    expect(estado).toBe(200)
  })
})
