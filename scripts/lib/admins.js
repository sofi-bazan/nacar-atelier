/*
 * scripts/lib/admins.js
 *
 * Crea la cuenta de la administradora en la base.
 *
 * Quién lo usa: scripts/crear-admin.js (desde la consola) y los tests.
 * Recibe: el `db` y { usuario, password, reemplazar }.
 * Devuelve: el documento creado.
 * Lanza un error con un mensaje claro si los datos no sirven o si ya existe
 * una administradora y no se pidió reemplazarla.
 *
 * SEGURIDAD: no hay registro público. La única forma de crear una cuenta es
 * este script, que corre en la compu de Sofía con acceso al .env. La
 * especificación prevé una sola administradora.
 */
import { validar, usuarioNuevo, passwordNueva } from '../../netlify/functions/_lib/validacion.js'
import { hashearPassword } from '../../netlify/functions/_lib/auth.js'

/** Crea (o reemplaza) la cuenta de administradora. */
export async function crearAdmin(db, { usuario, password, reemplazar = false }) {
  const usuarioValido = validar(usuarioNuevo, usuario)
  if (!usuarioValido.ok) throw new Error(`Usuario: ${usuarioValido.mensaje}`)
  const passwordValida = validar(passwordNueva, password)
  if (!passwordValida.ok) throw new Error(`Contraseña: ${passwordValida.mensaje}`)

  const admins = db.collection('admins')
  const existentes = await admins.countDocuments()
  if (existentes > 0 && !reemplazar) {
    throw new Error(
      'Ya existe una cuenta de administradora. Para reemplazarla (por ejemplo, si se perdió ' +
        'el acceso), corré: npm run crear-admin -- --reemplazar',
    )
  }
  if (reemplazar) {
    // Borrar la cuenta anterior también invalida sus sesiones: los tokens
    // apuntan a un id que ya no existe.
    await admins.deleteMany({})
  }

  const ahora = new Date()
  const admin = {
    usuario: usuarioValido.datos,
    hashPassword: await hashearPassword(password),
    versionSesion: 0,
    recuperacion: null,
    creadoEn: ahora,
    actualizadoEn: ahora,
  }
  const { insertedId } = await admins.insertOne(admin)
  return { _id: insertedId, ...admin }
}
