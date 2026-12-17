/*
 * compartido/useDatos.js
 *
 * Hook para cargar datos de la API en un componente.
 *
 * Uso:
 *   const { datos, error, cargando } = useDatos('/api/productos')
 *
 * Recibe: la ruta (o null para no pedir nada todavía).
 * Devuelve: { datos, error, cargando }. `error` es un ErrorApi (tiene `estado`).
 *
 * Usa la caché de un minuto de compartido/api.js.
 *
 * Por qué el nombre en inglés: React reconoce un hook SOLO si su nombre
 * empieza con "use". Es una convención obligatoria, no de estilo: gracias a
 * ella el linter (react-hooks) puede verificar que los hooks se llamen bien
 * (por ejemplo, nunca dentro de un if). Por eso los hooks propios del
 * proyecto se llaman useDatos, useLista, etc., aunque el resto esté en español.
 */
import { useEffect, useState } from 'react'
import { pedirConCache } from './api.js'

export function useDatos(ruta) {
  // Se guarda la ruta junto con el resultado: así, si la ruta cambia, se
  // sabe que el resultado guardado es de la ruta anterior y no se muestra.
  const [estado, setEstado] = useState({ ruta: null, datos: null, error: null })

  useEffect(() => {
    if (!ruta) return undefined
    // Si el componente se desmonta o la ruta cambia antes de que llegue la
    // respuesta, se ignora (evita mostrar datos viejos de un filtro anterior).
    let vigente = true
    pedirConCache(ruta).then(
      (datos) => vigente && setEstado({ ruta, datos, error: null }),
      (error) => vigente && setEstado({ ruta, datos: null, error }),
    )
    return () => {
      vigente = false
    }
  }, [ruta])

  const actual = estado.ruta === ruta
  return {
    datos: actual ? estado.datos : null,
    error: actual ? estado.error : null,
    cargando: Boolean(ruta) && !actual,
  }
}
