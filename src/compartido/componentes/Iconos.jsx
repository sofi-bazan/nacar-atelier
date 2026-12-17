/*
 * Iconos.jsx
 *
 * Iconos de línea fina de la marca, dibujados en SVG (sin librerías).
 * Usan `currentColor`, así toman el color del texto que los rodea; por
 * defecto conviene usarlos en dorado (var(--color-acento)).
 *
 * Uso:  <IconoConcha tamano={32} />   <EstrellaCuatroPuntas tamano={12} />
 * Recibe: tamano (px, opcional) y titulo (texto para lectores de pantalla,
 *         opcional; si no se pasa, el icono es decorativo y se oculta).
 * Devuelve: un <svg>.
 */

/** Atributos comunes: decorativo si no tiene título, accesible si lo tiene. */
function atributosAccesibles(titulo) {
  return titulo ? { role: 'img', 'aria-label': titulo } : { 'aria-hidden': true }
}

/** Concha de nácar: el símbolo de la marca. */
export function IconoConcha({ tamano = 24, titulo }) {
  return (
    <svg
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...atributosAccesibles(titulo)}
    >
      {/* Abanico de la concha */}
      <path d="M12 20 L4 9 Q4 3 12 3 Q20 3 20 9 Z" />
      {/* Nervaduras que salen de la base */}
      <path d="M12 20 L6.4 4.8 M12 20 L9.1 3.4 M12 20 V3 M12 20 L14.9 3.4 M12 20 L17.6 4.8" />
      {/* Bisagra */}
      <path d="M9.8 20 h4.4 l1.2 1.6 h-6.8 z" />
    </svg>
  )
}

/** Estrella de cuatro puntas, la de los separadores del catálogo. */
export function EstrellaCuatroPuntas({ tamano = 12, titulo }) {
  return (
    <svg
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill="currentColor"
      {...atributosAccesibles(titulo)}
    >
      <path d="M12 1 C12.7 8.5 15.5 11.3 23 12 C15.5 12.7 12.7 15.5 12 23 C11.3 15.5 8.5 12.7 1 12 C8.5 11.3 11.3 8.5 12 1 Z" />
    </svg>
  )
}

/** Atributos comunes de los iconos de trazo fino. */
function trazo(tamano, titulo) {
  return {
    width: tamano,
    height: tamano,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    ...atributosAccesibles(titulo),
  }
}

/** Globo de conversación (consultas por WhatsApp). Monocromo, sin el logo de la marca de WhatsApp. */
export function IconoMensaje({ tamano = 20, titulo }) {
  return (
    <svg {...trazo(tamano, titulo)}>
      <path d="M4 5.5h16v10H9.5L5.5 19v-3.5H4z" />
      <path d="M8 9.5h8M8 12.5h5" />
    </svg>
  )
}

/** Signo más. */
export function IconoMas({ tamano = 16, titulo }) {
  return (
    <svg {...trazo(tamano, titulo)}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}

/** Signo menos. */
export function IconoMenos({ tamano = 16, titulo }) {
  return (
    <svg {...trazo(tamano, titulo)}>
      <path d="M5 12h14" />
    </svg>
  )
}

/** Cruz (quitar, cerrar). */
export function IconoCerrar({ tamano = 16, titulo }) {
  return (
    <svg {...trazo(tamano, titulo)}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

/** Flecha fina hacia la derecha (links de "ver más"). */
export function IconoFlecha({ tamano = 16, titulo }) {
  return (
    <svg {...trazo(tamano, titulo)}>
      <path d="M4 12h15M14 7l5 5-5 5" />
    </svg>
  )
}

/** Gota (resistencia al agua). */
export function IconoGota({ tamano = 18, titulo }) {
  return (
    <svg {...trazo(tamano, titulo)}>
      <path d="M12 3.5c3 4 5.5 7 5.5 10a5.5 5.5 0 0 1-11 0c0-3 2.5-6 5.5-10z" />
    </svg>
  )
}

/** Flecha fina hacia arriba (subir en una lista ordenable). */
export function IconoSubir({ tamano = 16, titulo }) {
  return (
    <svg {...trazo(tamano, titulo)}>
      <path d="M12 19V5M7 10l5-5 5 5" />
    </svg>
  )
}

/** Flecha fina hacia abajo (bajar en una lista ordenable). */
export function IconoBajar({ tamano = 16, titulo }) {
  return (
    <svg {...trazo(tamano, titulo)}>
      <path d="M12 5v14M7 14l5 5 5-5" />
    </svg>
  )
}
