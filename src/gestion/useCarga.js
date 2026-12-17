/*
 * gestion/useCarga.js
 *
 * Hook para cargar datos del panel y poder recargarlos después de un cambio.
 *
 *   const { datos, error, cargando, recargar, setDatos } = useCarga('/api/admin-productos')
 *
 * A diferencia de useDatos (la tienda), no usa caché: el panel siempre
 * muestra lo último que hay en la base.
 */
import { useCallback, useEffect, useState } from 'react'
import { pedirAdmin } from './api.js'

export function useCarga(ruta) {
  const [estado, setEstado] = useState({ datos: null, error: null, cargando: true })
  const [vuelta, setVuelta] = useState(0)

  useEffect(() => {
    let vigente = true
    pedirAdmin(ruta).then(
      (datos) => vigente && setEstado({ datos, error: null, cargando: false }),
      (error) => vigente && setEstado({ datos: null, error, cargando: false }),
    )
    return () => {
      vigente = false
    }
  }, [ruta, vuelta])

  /** Vuelve a pedir los datos (después de guardar algo, por ejemplo). */
  const recargar = useCallback(() => setVuelta((n) => n + 1), [])

  /** Reemplaza los datos en pantalla sin volver a pedirlos (cambios chicos, como el stock). */
  const setDatos = useCallback(
    (actualizar) =>
      setEstado((actual) => ({
        ...actual,
        datos: typeof actualizar === 'function' ? actualizar(actual.datos) : actualizar,
      })),
    [],
  )

  return { ...estado, recargar, setDatos }
}
