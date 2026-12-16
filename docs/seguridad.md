# Seguridad

> Se actualiza en cada etapa. Última: **etapa 1 (base del proyecto)**.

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

### Por qué la CSP no está en `netlify.toml`

`netlify dev` aplica en local los mismos encabezados que en producción. Pero Vite, en desarrollo, inyecta un script en línea para la recarga en caliente, y `script-src 'self'` lo bloquearía.

Por eso la CSP se escribe en `dist/_headers` **solo cuando el build corre en Netlify**, que es cuando la variable `NETLIFY` vale `true`. Para revisarla en local, armá el build con esa variable y abrí `dist/_headers`:

- en Git Bash: `NETLIFY=true npm run build`;
- en PowerShell: `$env:NETLIFY='true'; npm run build; Remove-Item Env:NETLIFY`.

Después borrá `dist/`: si queda ese archivo, `netlify dev` lo toma y el desarrollo local deja de andar.

El test `tests/unit/csp.test.js` falla si alguien la afloja.

## Dependencias

`npm audit` muestra alertas (moderadas y una alta) que vienen todas de `netlify-cli`. Es una herramienta de desarrollo: no se incluye en el sitio publicado ni en las funciones. Igual conviene actualizarla cuando salga una versión que las corrija.

npm 11 bloquea por defecto los scripts de instalación de paquetes. Quedaron bloqueados los de `netlify-cli` (instala el autocompletado de la terminal) y `esbuild` (verifica su binario), porque ninguno hace falta para que funcionen.

## Pendiente (próximas etapas)

Validación con Zod contra la inyección NoSQL, contraseñas con bcrypt, cookie de sesión `HttpOnly` + `Secure` + `SameSite=Strict`, límite de intentos de login, verificación de la sesión y del origen en cada endpoint `admin-*`, subida firmada a Cloudinary y errores genéricos. Ver la sección "Seguridad" de la especificación.
