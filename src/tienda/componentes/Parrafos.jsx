/*
 * tienda/componentes/Parrafos.jsx
 *
 * Muestra un texto largo (por ejemplo, "Nosotras", editable desde el panel)
 * separado en párrafos por las líneas en blanco.
 *
 * Uso: <Parrafos texto={textos.nosotras} />
 * Recibe: un texto plano.
 * Devuelve: uno o más <p>.
 *
 * SEGURIDAD: XSS. El texto se muestra como TEXTO (React lo escapa), nunca
 * como HTML: si la dueña (o alguien que robara su sesión) escribiera
 * <script> o <img onerror=...>, se vería tal cual y no se ejecutaría. Por
 * eso no hay "negritas" ni links en estos textos: es el precio de no usar
 * dangerouslySetInnerHTML, que el proyecto prohíbe.
 */
export default function Parrafos({ texto, className }) {
  const parrafos = texto
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
  return parrafos.map((parrafo, indice) => (
    <p key={indice} className={className}>
      {parrafo}
    </p>
  ))
}
