/*
 * tests/unit/auth.test.js
 *
 * Piezas de _lib/auth.js por separado: contraseñas, token de sesión, cookie
 * y verificación de origen (CSRF). Incluye ataques conocidos a los JWT.
 */
import { describe, it, expect, beforeAll } from 'vitest'
import jwt from 'jsonwebtoken'
import { ObjectId } from 'mongodb'
import {
  hashearPassword,
  verificarPassword,
  HASH_SENUELO,
  COSTO_BCRYPT,
  sha256,
  crearToken,
  verificarToken,
  cookieSesion,
  cookieBorrada,
  leerCookie,
  verificarPedidoDelPanel,
  DURACION_SESION,
} from '../../netlify/functions/_lib/auth.js'

const SECRETO = 'clave-de-prueba-solo-para-tests-'.repeat(2)
const admin = { _id: new ObjectId(), versionSesion: 3 }

beforeAll(() => {
  process.env.JWT_SECRET = SECRETO
  process.env.URL_SITIO = 'http://localhost:8888'
})

/** Pasa un objeto a base64url (para armar tokens falsos a mano). */
const b64 = (objeto) => Buffer.from(JSON.stringify(objeto)).toString('base64url')

describe('contraseñas', () => {
  it('el hash no contiene la contraseña y se verifica bien', async () => {
    const hash = await hashearPassword('una-contraseña-larga')
    expect(hash).not.toContain('una-contraseña-larga')
    expect(hash).toMatch(/^\$2b\$12\$/)
    expect(await verificarPassword('una-contraseña-larga', hash)).toBe(true)
    expect(await verificarPassword('otra-contraseña', hash)).toBe(false)
  })

  it('dos hashes de la misma contraseña son distintos (sal aleatoria)', async () => {
    const [a, b] = await Promise.all([
      hashearPassword('repetida-123'),
      hashearPassword('repetida-123'),
    ])
    expect(a).not.toBe(b)
  })

  it('el hash señuelo tiene el mismo costo que los reales y no coincide con nada obvio', async () => {
    expect(HASH_SENUELO.startsWith(`$2b$${COSTO_BCRYPT}$`)).toBe(true)
    expect(await verificarPassword('', HASH_SENUELO)).toBe(false)
    expect(await verificarPassword('password', HASH_SENUELO)).toBe(false)
  })

  it('sha256 da 64 caracteres hexadecimales', () => {
    expect(sha256('hola')).toMatch(/^[a-f0-9]{64}$/)
  })
})

describe('token de sesión', () => {
  it('un token recién creado se verifica y trae id y versión', () => {
    const datos = verificarToken(crearToken(admin))
    expect(datos.sub).toBe(String(admin._id))
    expect(datos.v).toBe(3)
    expect(datos.exp - datos.iat).toBe(DURACION_SESION)
  })

  it('rechaza un token modificado (por ejemplo, cambiando la versión)', () => {
    const [cabecera, , firma] = crearToken(admin).split('.')
    const contenidoFalso = b64({ sub: String(admin._id), v: 99 })
    expect(verificarToken(`${cabecera}.${contenidoFalso}.${firma}`)).toBeNull()
  })

  it('rechaza un token firmado con otra clave', () => {
    const falso = jwt.sign({ v: 3 }, 'otra-clave-que-no-es-la-nuestra-1234567890', {
      subject: String(admin._id),
      issuer: 'nacar-atelier',
      audience: 'panel',
    })
    expect(verificarToken(falso)).toBeNull()
  })

  it('rechaza un token sin firma ("alg: none")', () => {
    const sinFirma = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({
      sub: String(admin._id),
      v: 3,
      iss: 'nacar-atelier',
      aud: 'panel',
    })}.`
    expect(verificarToken(sinFirma)).toBeNull()
  })

  it('rechaza un token vencido', () => {
    const vencido = jwt.sign({ v: 3, exp: Math.floor(Date.now() / 1000) - 10 }, SECRETO, {
      subject: String(admin._id),
      issuer: 'nacar-atelier',
      audience: 'panel',
    })
    expect(verificarToken(vencido)).toBeNull()
  })

  it('rechaza basura y vacío', () => {
    expect(verificarToken('')).toBeNull()
    expect(verificarToken('no.es.un.token')).toBeNull()
  })

  it('no arranca con una clave corta', () => {
    const anterior = process.env.JWT_SECRET
    process.env.JWT_SECRET = 'corta'
    expect(() => crearToken(admin)).toThrow(/JWT_SECRET/)
    process.env.JWT_SECRET = anterior
  })
})

describe('cookie', () => {
  it('tiene todos los atributos de seguridad', () => {
    const cookie = cookieSesion('abc')
    for (const atributo of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/', 'Max-Age=28800']) {
      expect(cookie).toContain(atributo)
    }
  })

  it('la cookie de logout vence en el acto', () => {
    expect(cookieBorrada()).toContain('Max-Age=0')
  })

  it('lee la cookie correcta entre varias', () => {
    const req = new Request('http://x', { headers: { Cookie: 'otra=1; nacar_sesion=a.b.c; x=2' } })
    expect(leerCookie(req, 'nacar_sesion')).toBe('a.b.c')
    expect(leerCookie(new Request('http://x'), 'nacar_sesion')).toBeNull()
  })
})

describe('verificarPedidoDelPanel (CSRF)', () => {
  /** Arma un pedido con esos encabezados. */
  const pedido = (encabezados) => new Request('http://x', { headers: encabezados })

  it('acepta el pedido del panel', () => {
    expect(
      verificarPedidoDelPanel(
        pedido({ 'X-Requested-With': 'fetch', Origin: 'http://localhost:8888' }),
      ),
    ).toBeNull()
  })

  it('acepta sin Origin (los navegadores no lo mandan en algunos GET del mismo sitio)', () => {
    expect(verificarPedidoDelPanel(pedido({ 'X-Requested-With': 'fetch' }))).toBeNull()
  })

  it('rechaza sin X-Requested-With', () => {
    expect(verificarPedidoDelPanel(pedido({ Origin: 'http://localhost:8888' })).status).toBe(403)
  })

  it('rechaza un pedido que viene de otro sitio', () => {
    const r = verificarPedidoDelPanel(
      pedido({ 'X-Requested-With': 'fetch', Origin: 'https://malo.com' }),
    )
    expect(r.status).toBe(403)
  })

  it('rechaza un origen parecido pero distinto', () => {
    const r = verificarPedidoDelPanel(
      pedido({ 'X-Requested-With': 'fetch', Origin: 'http://localhost:8888.malo.com' }),
    )
    expect(r.status).toBe(403)
  })
})
