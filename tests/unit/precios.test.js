/*
 * tests/unit/precios.test.js
 *
 * Reglas de negocio de _lib/precios.js: precio final con descuento,
 * redondeo, disponibilidad y etiquetas. Todas reciben `ahora` fijo, así los
 * resultados no dependen del día en que se corren los tests.
 */
import { describe, it, expect } from 'vitest'
import {
  porcentajeVigente,
  calcularPrecioFinal,
  calcularDisponibilidad,
  esNuevo,
  calcularEtiquetas,
} from '../../netlify/functions/_lib/precios.js'

const AHORA = new Date('2026-12-16T12:00:00Z')
const AYER = new Date('2026-12-15T12:00:00Z')
const MANANA = new Date('2026-12-17T12:00:00Z')
const diasAtras = (n) => new Date(AHORA.getTime() - n * 24 * 60 * 60 * 1000)

describe('porcentajeVigente', () => {
  it('sin descuento devuelve 0', () => {
    expect(porcentajeVigente(null, AHORA)).toBe(0)
    expect(porcentajeVigente(undefined, AHORA)).toBe(0)
  })

  it('sin fecha de fin está vigente', () => {
    expect(porcentajeVigente({ porcentaje: 15, hasta: null }, AHORA)).toBe(15)
  })

  it('con fecha de fin futura está vigente', () => {
    expect(porcentajeVigente({ porcentaje: 15, hasta: MANANA }, AHORA)).toBe(15)
  })

  it('con fecha de fin pasada deja de aplicarse solo', () => {
    expect(porcentajeVigente({ porcentaje: 15, hasta: AYER }, AHORA)).toBe(0)
  })

  it('justo en la fecha de fin ya no aplica', () => {
    expect(porcentajeVigente({ porcentaje: 15, hasta: AHORA }, AHORA)).toBe(0)
  })

  it('ignora porcentajes fuera de 1–90 o no enteros', () => {
    expect(porcentajeVigente({ porcentaje: 0 }, AHORA)).toBe(0)
    expect(porcentajeVigente({ porcentaje: 95 }, AHORA)).toBe(0)
    expect(porcentajeVigente({ porcentaje: 12.5 }, AHORA)).toBe(0)
    expect(porcentajeVigente({ porcentaje: '15' }, AHORA)).toBe(0)
  })
})

describe('calcularPrecioFinal', () => {
  it('sin descuento es el precio original', () => {
    expect(calcularPrecioFinal(20000, null, AHORA)).toBe(20000)
  })

  it('el ejemplo de la especificación: $12.750 redondea a $12.800', () => {
    // 15000 con 15 % = 12750 → la centena más cercana, las de 50 suben.
    expect(calcularPrecioFinal(15000, { porcentaje: 15 }, AHORA)).toBe(12800)
  })

  it('redondea para abajo por debajo de 50', () => {
    // 13000 con 2 % = 12740 → 12700
    expect(calcularPrecioFinal(13000, { porcentaje: 2 }, AHORA)).toBe(12700)
  })

  it('un precio redondo queda igual', () => {
    expect(calcularPrecioFinal(22000, { porcentaje: 20 }, AHORA)).toBe(17600)
  })

  it('con un descuento vencido es el precio original', () => {
    expect(calcularPrecioFinal(15000, { porcentaje: 15, hasta: AYER }, AHORA)).toBe(15000)
  })

  it('nunca da $0', () => {
    expect(calcularPrecioFinal(100, { porcentaje: 90 }, AHORA)).toBe(100)
  })
})

describe('calcularDisponibilidad', () => {
  it('modo "consultar" no muestra estado, aunque no haya stock', () => {
    expect(calcularDisponibilidad(0, 'consultar')).toBe('consultar')
    expect(calcularDisponibilidad(10, 'consultar')).toBe('consultar')
  })

  it('stock 0 es agotado', () => {
    expect(calcularDisponibilidad(0, 'automatico')).toBe('agotado')
  })

  it('2 o menos es "últimas unidades" (umbral por defecto)', () => {
    expect(calcularDisponibilidad(1, 'automatico')).toBe('ultimas')
    expect(calcularDisponibilidad(2, 'automatico')).toBe('ultimas')
    expect(calcularDisponibilidad(3, 'automatico')).toBe('disponible')
  })

  it('respeta otro umbral', () => {
    expect(calcularDisponibilidad(4, 'automatico', 5)).toBe('ultimas')
  })

  it('con umbral 0 no existe "últimas unidades"', () => {
    expect(calcularDisponibilidad(1, 'automatico', 0)).toBe('disponible')
    expect(calcularDisponibilidad(0, 'automatico', 0)).toBe('agotado')
  })
})

describe('esNuevo', () => {
  it('es nuevo durante los primeros 30 días', () => {
    expect(esNuevo(diasAtras(0), AHORA)).toBe(true)
    expect(esNuevo(diasAtras(29), AHORA)).toBe(true)
  })

  it('deja de serlo a los 30 días', () => {
    expect(esNuevo(diasAtras(30), AHORA)).toBe(false)
  })

  it('sin fecha de publicación no es nuevo', () => {
    expect(esNuevo(null, AHORA)).toBe(false)
  })
})

describe('calcularEtiquetas', () => {
  it('suma todas las que corresponden, en orden', () => {
    const etiquetas = calcularEtiquetas(
      {
        publicadoEn: diasAtras(2),
        descuento: { porcentaje: 10 },
        waterproof: true,
        disponibilidad: 'ultimas',
      },
      AHORA,
    )
    expect(etiquetas).toEqual(['nuevo', 'oferta', 'waterproof', 'ultimas'])
  })

  it('agotado aparece como etiqueta', () => {
    const etiquetas = calcularEtiquetas(
      { publicadoEn: diasAtras(90), waterproof: false, disponibilidad: 'agotado' },
      AHORA,
    )
    expect(etiquetas).toEqual(['agotado'])
  })

  it('sin nada especial no lleva etiquetas', () => {
    const etiquetas = calcularEtiquetas(
      { publicadoEn: diasAtras(90), waterproof: false, disponibilidad: 'disponible' },
      AHORA,
    )
    expect(etiquetas).toEqual([])
  })
})
