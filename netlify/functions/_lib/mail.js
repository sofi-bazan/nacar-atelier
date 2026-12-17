/*
 * _lib/mail.js
 *
 * Envío de mails con Resend.
 *
 * Quién lo usa: admin-recuperar.js.
 * Recibe: lee RESEND_API_KEY, MAIL_REMITENTE y MAIL_RECUPERACION de las
 * variables de entorno.
 * Devuelve: enviarMailRecuperacion(enlace) termina sin valor si el mail se
 * envió, o lanza un error si no.
 *
 * Nota sobre Resend: mientras no se verifique un dominio propio en Resend, el
 * remitente tiene que ser onboarding@resend.dev, y solo se puede enviar al
 * mail de la cuenta de Resend.
 */
import { Resend } from 'resend'

/** Manda el mail con el link para elegir una contraseña nueva. */
export async function enviarMailRecuperacion(enlace) {
  const { RESEND_API_KEY, MAIL_REMITENTE, MAIL_RECUPERACION } = process.env
  if (!RESEND_API_KEY || !MAIL_REMITENTE || !MAIL_RECUPERACION) {
    throw new Error('Faltan variables de entorno de Resend (RESEND_API_KEY, MAIL_*)')
  }

  const resend = new Resend(RESEND_API_KEY)
  // El SDK de Resend no lanza errores: los devuelve en `error`.
  const { error } = await resend.emails.send({
    from: MAIL_REMITENTE,
    to: MAIL_RECUPERACION,
    subject: 'Nacar Atelier · Elegí una contraseña nueva',
    text: [
      'Hola,',
      '',
      'Pediste elegir una contraseña nueva para el panel de Nacar Atelier.',
      'Entrá a este link (vale por 30 minutos y sirve una sola vez):',
      '',
      enlace,
      '',
      'Si no lo pediste vos, ignorá este mail: tu contraseña no cambia.',
    ].join('\n'),
    // El enlace lo arma el servidor (URL_SITIO + token aleatorio): no
    // contiene nada escrito por una persona, así que no hay riesgo de
    // inyectar HTML en el mail.
    html: `
      <p>Hola,</p>
      <p>Pediste elegir una contraseña nueva para el panel de Nacar Atelier.</p>
      <p><a href="${enlace}">Elegir contraseña nueva</a></p>
      <p>El link vale por 30 minutos y sirve una sola vez.</p>
      <p>Si no lo pediste vos, ignorá este mail: tu contraseña no cambia.</p>
    `,
  })
  if (error) throw new Error(`Resend: ${error.message ?? error.name}`)
}
