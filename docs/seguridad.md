# Seguridad

> Se actualiza en cada etapa. Última: **etapa 2 (API pública y base de datos)**.

Toda la seguridad real se resuelve en el servidor (las funciones de Netlify), porque lo que corre en el navegador se puede ver y modificar. En el código, cada medida lleva un comentario `// SEGURIDAD:` (o `# SEGURIDAD:` en los `.toml`) que explica qué ataque evita. Para encontrarlas todas:

```bash
git grep -n "SEGURIDAD:"
```

## Medidas implementadas

### Etapa 1

| Riesgo                                                       | Medida                                                                                                                                                                        | Dónde                                                            |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| XSS (código inyectado)                                       | **Content-Security-Policy**: solo se ejecutan scripts propios (sin código en línea), las imágenes solo pueden venir del sitio o de Cloudinary y las fuentes, del propio sitio | `vite.config.js` (genera `dist/_headers` en el build de Netlify) |
| XSS en los textos                                            | ESLint **prohíbe `dangerouslySetInnerHTML`** (`react/no-danger`) y las URLs `javascript:`                                                                                     | `eslint.config.js`                                               |
| Tabnabbing                                                   | ESLint exige `rel="noreferrer"` en los links con `target="_blank"`                                                                                                            | `eslint.config.js`                                               |
| Clickjacking                                                 | `X-Frame-Options: DENY` y `frame-ancestors 'none'`                                                                                                                            | `netlify.toml`, CSP                                              |
| Tipo de archivo "adivinado"                                  | `X-Content-Type-Options: nosniff`                                                                                                                                             | `netlify.toml`                                                   |
| Filtrar rutas al salir del sitio                             | `Referrer-Policy: strict-origin-when-cross-origin`                                                                                                                            | `netlify.toml`                                                   |
| Conexión sin cifrar (robo de cookie en wifi pública)         | `Strict-Transport-Security` (HSTS, 1 año)                                                                                                                                     | `netlify.toml`                                                   |
| Uso de cámara, micrófono o ubicación por un script inyectado | `Permissions-Policy` los apaga                                                                                                                                                | `netlify.toml`                                                   |
| Panel en Google                                              | `X-Robots-Tag: noindex` en `/gestion`, `<meta name="robots">` en el panel y `Disallow` en `robots.txt`. **Esto no es seguridad**: la protección real es el login              | `netlify.toml`, `Gestion.jsx`, `public/robots.txt`               |
| Peso del panel en la tienda                                  | El panel se carga aparte con `React.lazy`                                                                                                                                     | `App.jsx`                                                        |
| Claves en el repositorio                                     | `.env` en `.gitignore` y `.env.example` sin valores                                                                                                                           | Raíz                                                             |
| Código fuente expuesto                                       | El build no publica _source maps_                                                                                                                                             | `vite.config.js`                                                 |

### Etapa 2 (API pública y base de datos)

| Riesgo                                  | Medida                                                                                                                                                                                      | Dónde                                           |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Inyección NoSQL                         | Cada parámetro se valida con **Zod** (tipo, valores permitidos y largo) antes de llegar a una consulta. Un objeto como `{ "$ne": null }` en lugar de un texto se rechaza con 400            | `_lib/validacion.js`, al inicio de cada función |
| Inyección NoSQL (segunda barrera)       | `contieneOperadores()` rechaza cualquier dato con claves que empiecen con `$` o tengan un punto                                                                                             | `_lib/validacion.js`                            |
| Ids inventados                          | Los ids se validan con una expresión regular de 24 caracteres hexadecimales. `ObjectId.isValid` solo no alcanza: acepta cualquier texto de 12 caracteres                                    | `_lib/validacion.js`                            |
| Parámetros inesperados                  | Solo se leen los parámetros conocidos; `categoria[$ne]=x` no es la clave `categoria` y se ignora                                                                                            | `leerParametros()`                              |
| Operadores de la búsqueda de texto      | La búsqueda separa por todo lo que no sea letra o número, así que las comillas y el `-` (que en `$text` significan "frase exacta" y "excluir") se descartan                                 | `_lib/busqueda.js`                              |
| Textos enormes (denegación de servicio) | La búsqueda acepta de 2 a 60 caracteres y como máximo 6 palabras                                                                                                                            | `_lib/validacion.js`, `_lib/busqueda.js`        |
| Datos de más en las respuestas          | Las respuestas públicas se arman campo por campo (**lista blanca**). Nunca salen el stock exacto, el estado, el `publicId` de Cloudinary ni las fechas internas. Hay tests que lo verifican | `_lib/catalogo.js`, `configuracion.js`          |
| Borradores visibles                     | Todas las consultas públicas filtran `estado: 'publicado'`. Un borrador pedido por su slug responde 404, igual que uno inexistente                                                          | `productos.js`, `producto.js`                   |
| Errores que revelan información         | Al navegador solo llega "Ocurrió un error…"; el detalle va a `console.error` (el log de Netlify)                                                                                            | `_lib/respuestas.js`                            |
| Métodos no previstos                    | Los endpoints públicos solo aceptan `GET`; el resto responde 405                                                                                                                            | Cada función                                    |
| Datos mal formados en la base           | Validadores `$jsonSchema` con `additionalProperties: false`: la base rechaza documentos inválidos aunque alguien se saltee la API                                                           | `scripts/lib/esquemas.js`                       |
| Pisar datos reales con los de prueba    | `db:datos-prueba` exige `--confirmar` si la base no es local                                                                                                                                | `scripts/cargar-datos-prueba.js`                |
| Conexiones colgadas                     | La conexión a Mongo falla a los 5 segundos si la base no responde, y cada contenedor usa como máximo 5 conexiones                                                                           | `_lib/db.js`                                    |

### Por qué la CSP no está en `netlify.toml`

`netlify dev` aplica en local los mismos encabezados que en producción. Pero Vite, en desarrollo, inyecta un script en línea para la recarga en caliente, y `script-src 'self'` lo bloquearía.

Por eso la CSP se escribe en `dist/_headers` **solo cuando el build corre en Netlify**, que es cuando la variable `NETLIFY` vale `true`. Para revisarla en local, armá el build con esa variable y abrí `dist/_headers`:

- en Git Bash: `NETLIFY=true npm run build`;
- en PowerShell: `$env:NETLIFY='true'; npm run build; Remove-Item Env:NETLIFY`.

Después borrá `dist/`: si queda ese archivo, `netlify dev` lo toma y el desarrollo local deja de andar.

El test `tests/unit/csp.test.js` falla si alguien la afloja.

## Dependencias

`npm audit` muestra alertas (moderadas y una alta) que vienen todas de `netlify-cli`. Es una herramienta de desarrollo: no se incluye en el sitio publicado ni en las funciones. Igual conviene actualizarla cuando salga una versión que las corrija.

npm 11 bloquea por defecto los scripts de instalación de paquetes. Quedaron bloqueados estos, porque ninguno hace falta para que funcionen:

- `netlify-cli`: instala el autocompletado de la terminal;
- `esbuild`: verifica su binario;
- `mongodb-memory-server`: descarga MongoDB por adelantado. Sin el script, lo descarga la primera vez que se usa.

## Pendiente (próximas etapas)

Contraseñas con bcrypt, cookie de sesión `HttpOnly` + `Secure` + `SameSite=Strict`, límite de intentos de login, verificación de la sesión y del origen en cada endpoint `admin-*`, subida firmada a Cloudinary y errores genéricos. Ver la sección "Seguridad" de la especificación.
