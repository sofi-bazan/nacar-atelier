/*
 * tests/unit/productos-admin.test.js
 *
 * Funciones puras del panel: fin de día de un descuento, alertas de stock y
 * normalización de WhatsApp e Instagram.
 */
import { describe, it, expect } from 'vitest'
import { finDelDia, calcularAlerta } from '../../netlify/functions/_lib/productos.js'
import {
  normalizarWhatsapp,
  normalizarInstagram,
} from '../../netlify/functions/admin-configuracion.js'

describe('finDelDia', () => {
  it('el 31/12 termina a las 00:00 del 1/1 en Argentina (03:00 UTC)', () => {
    expect(finDelDia('2026-12-31').toISOString()).toBe('2027-01-01T03:00:00.000Z')
  })

  it('devuelve null para días que no existen', () => {
    expect(finDelDia('2026-02-30')).toBeNull()
    expect(finDelDia('2026-13-01')).toBeNull()
  })

  it('acepta el 29 de febrero en un año bisiesto', () => {
    expect(finDelDia('2028-02-29')).not.toBeNull()
  })
})

describe('calcularAlerta', () => {
  const publicado = (stock) => ({ estado: 'publicado', stock })

  it('agotado con stock 0, stock bajo hasta el umbral, nada por encima', () => {
    expect(calcularAlerta(publicado(0), 2)).toBe('agotado')
    expect(calcularAlerta(publicado(2), 2)).toBe('stock-bajo')
    expect(calcularAlerta(publicado(3), 2)).toBeNull()
  })

  it('con umbral 0 solo avisa los agotados', () => {
    expect(calcularAlerta(publicado(1), 0)).toBeNull()
    expect(calcularAlerta(publicado(0), 0)).toBe('agotado')
  })

  it('los borradores no generan avisos', () => {
    expect(calcularAlerta({ estado: 'borrador', stock: 0 }, 2)).toBeNull()
  })
})

describe('normalizarWhatsapp', () => {
  it('convierte los formatos habituales al de wa.me', () => {
    expect(normalizarWhatsapp('261 250-8683')).toBe('5492612508683')
    expect(normalizarWhatsapp('+54 261 250 8683')).toBe('5492612508683')
    expect(normalizarWhatsapp('+54 9 261 250-8683')).toBe('5492612508683')
    expect(normalizarWhatsapp('5492612508683')).toBe('5492612508683')
  })

  it('vacío queda vacío y un número corto es inválido', () => {
    expect(normalizarWhatsapp('')).toBe('')
    expect(normalizarWhatsapp('12345')).toBeNull()
  })
})

describe('normalizarInstagram', () => {
  it('saca la @ y la URL', () => {
    expect(normalizarInstagram('@nacar_atelier_')).toBe('nacar_atelier_')
    expect(normalizarInstagram('https://instagram.com/nacar_atelier_/')).toBe('nacar_atelier_')
  })

  it('rechaza espacios y caracteres raros', () => {
    expect(normalizarInstagram('nacar atelier')).toBeNull()
    expect(normalizarInstagram('<script>')).toBeNull()
  })
})
