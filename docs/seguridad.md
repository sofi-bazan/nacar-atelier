# Seguridad

> Se actualiza en cada etapa. Última: **etapa 8 (tests de punta a punta, CI y deploy)**.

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

### Etapa 3 (autenticación)

| Riesgo                                                     | Medida                                                                                                                                                                                                              | Dónde                                                     |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Contraseñas robadas de la base                             | **bcrypt** con costo 12 y sal aleatoria; nunca texto plano. El validador de `admins` rechaza cualquier `hashPassword` que no tenga el formato de bcrypt                                                             | `_lib/auth.js`, `scripts/lib/esquemas.js`                 |
| Contraseñas débiles                                        | Mínimo 10 caracteres. Máximo 72 bytes, porque bcrypt ignora el resto sin avisar                                                                                                                                     | `_lib/validacion.js`                                      |
| Fuerza bruta en el login                                   | Máximo 5 fallos cada 15 minutos por IP y usuario (429 con `Retry-After`). Bloquea incluso la contraseña correcta                                                                                                    | `admin-login.js`, `_lib/limite-intentos.js`               |
| Falsear la IP para saltear el límite                       | Se usa la IP que da Netlify (`context.ip`), nunca `X-Forwarded-For`                                                                                                                                                 | `_lib/limite-intentos.js`                                 |
| Averiguar qué usuarios existen                             | Mismo mensaje para usuario o contraseña incorrectos. **Hash señuelo**: si el usuario no existe, bcrypt corre igual, así el tiempo de respuesta no lo delata                                                         | `admin-login.js`, `_lib/auth.js`                          |
| Robo de la sesión (XSS)                                    | JWT en una cookie `HttpOnly` (JavaScript no la lee), `Secure` (solo HTTPS), `SameSite=Strict`. Dura 8 horas                                                                                                         | `_lib/auth.js`                                            |
| Token falsificado                                          | Firma HS256 con `JWT_SECRET` (mínimo 32 caracteres). Se acepta **solo** HS256, así que un token con `alg: none` o con otro algoritmo se rechaza. También se verifican emisor (`issuer`) y destinatario (`audience`) | `_lib/auth.js`                                            |
| Sesión que sigue valiendo después de cambiar la contraseña | `versionSesion` en el token y en la base: cambiar o recuperar la contraseña cierra **todas** las sesiones abiertas                                                                                                  | `_lib/auth.js`, `admin-password.js`, `admin-recuperar.js` |
| CSRF                                                       | `SameSite=Strict` + `X-Requested-With` obligatorio + `Origin` igual a `URL_SITIO` + cuerpos solo en JSON (un formulario de otro sitio no puede mandar JSON). Si falla, **403**                                      | `_lib/auth.js`, `_lib/validacion.js`                      |
| Endpoints de administración sin protección                 | Cada endpoint que la necesita llama primero a `requerirSesion()`, que verifica todo en el servidor                                                                                                                  | `admin-sesion.js`, `admin-password.js`                    |
| Cambio de contraseña con una sesión ajena abierta          | Pide la contraseña actual, y los errores cuentan para el límite de intentos                                                                                                                                         | `admin-password.js`                                       |
| Link de recuperación robado o adivinado                    | Token de 32 bytes aleatorios, de un solo uso, que vence en 30 minutos. En la base se guarda su SHA-256. Va después de `#` en el link, así no queda en logs ni en el `Referer`                                       | `admin-recuperar.js`                                      |
| Averiguar usuarios con la recuperación                     | Respuesta idéntica exista o no el usuario. El mail se manda en segundo plano (`context.waitUntil`), para que el tiempo de respuesta no lo delate. Un error al enviarlo no cambia la respuesta                       | `admin-recuperar.js`                                      |
| Llenar de mails la casilla de la marca                     | Máximo 3 pedidos de recuperación cada 15 minutos por IP                                                                                                                                                             | `admin-recuperar.js`                                      |
| Registro de cuentas por cualquiera                         | No hay registro público. La cuenta se crea con `npm run crear-admin` desde la consola, con acceso al `.env`                                                                                                         | `scripts/crear-admin.js`                                  |
| Cuerpos enormes (denegación de servicio)                   | Máximo 10 KB por pedido                                                                                                                                                                                             | `_lib/validacion.js`                                      |

### Etapa 4 (gestión)

| Riesgo                                                                                                                     | Medida                                                                                                                                                                       | Dónde                                           |
| -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Un endpoint de gestión que se olvide de proteger                                                                           | Todos se arman con `crearHandlerAdmin()`, que verifica sesión y CSRF **antes** de llamar a cualquier función del endpoint. Un test recorre los 18 métodos de los 6 endpoints | `_lib/admin.js`, `admin-seguridad.test.js`      |
| Inyección NoSQL en los datos del panel                                                                                     | Esquemas de Zod con `strictObject` (rechazan claves de más), `contieneOperadores()` y los ids del `?id=` validados                                                           | `_lib/validacion.js`, `_lib/admin.js`           |
| Asignación masiva (_mass assignment_): mandar campos que no deberían poder cambiarse, como `slug`, `publicadoEn` o `fotos` | Solo se escriben los campos que define el esquema. Los demás los calcula el servidor                                                                                         | `admin-productos.js`                            |
| Tipos raros (precio "1000", stock 1.5)                                                                                     | `z.number().int()` y validadores `$jsonSchema` con `int`                                                                                                                     | `_lib/validacion.js`, `scripts/lib/esquemas.js` |
| Stock inconsistente por pedidos simultáneos                                                                                | `$inc` atómico, con la condición `stock >= -cambio` dentro de la misma operación. Probado con 20 pedidos a la vez                                                            | `admin-stock.js`                                |
| Expresiones regulares con datos del usuario                                                                                | El slug se escapa antes de usarlo en `$regex`                                                                                                                                | `_lib/productos.js`                             |
| Operaciones a medias                                                                                                       | Descuentos y destacados: si algún id no existe, no se aplica a ninguno                                                                                                       | `admin-descuentos.js`, `admin-productos.js`     |
| Fotos huérfanas en Cloudinary                                                                                              | Se borran **antes** que el producto; si falla, el producto no se borra. Hasta la etapa 6, cualquier intento de borrar fotos falla a propósito                                | `admin-productos.js`, `_lib/fotos.js`           |
| Datos rotos al eliminar                                                                                                    | Un material en uso no se puede eliminar (409). Al eliminar una colección, sus productos quedan sin colección                                                                 | `admin-materiales.js`, `admin-colecciones.js`   |

### Etapa 5 (tienda)

| Riesgo                                                | Medida                                                                                                                                                                                        | Dónde                                     |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| XSS en los textos de productos y de la tienda         | Todo se muestra como texto con JSX (React lo escapa). Los textos largos se separan en párrafos sin interpretar HTML. Un test comprueba que un nombre con `<script>` no crea ningún `<script>` | `Parrafos.jsx`, `tienda-paginas.test.jsx` |
| Datos manipulados en `localStorage`                   | Cada item de la lista se valida al leerlo: id, slug, cantidad (1–10), precio, largo del nombre y foto (solo `/…` o `https://…`, nunca `javascript:` ni `data:`). Los inválidos se descartan   | `src/tienda/lista.js`                     |
| Precios viejos o alterados en la lista                | El total y el mensaje se arman con los precios **actualizados** de la API al abrir la lista. Igual, el precio final lo confirma la dueña por WhatsApp                                         | `Lista.jsx`                               |
| Links de WhatsApp alterados por un nombre de producto | El número se acepta solo si son dígitos y el mensaje pasa por `encodeURIComponent` (un `&` en un nombre no agrega parámetros)                                                                 | `src/tienda/whatsapp.js`                  |
| Tabnabbing                                            | Todos los links externos (WhatsApp, Instagram) llevan `rel="noreferrer"`. Lo exige ESLint                                                                                                     | Toda la tienda                            |
| Datos de más                                          | La tienda solo usa los endpoints públicos, que nunca devuelven stock ni borradores                                                                                                            | —                                         |

### Etapa 7 (panel)

| Riesgo                                        | Medida                                                                                                                                          | Dónde                                  |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| CSRF                                          | Todos los pedidos del panel llevan `X-Requested-With` (la API los rechaza sin él). Un test lo verifica                                          | `src/gestion/api.js`, `panel.test.jsx` |
| Robo de la sesión                             | El panel nunca lee ni guarda la sesión: viaja en la cookie `HttpOnly`. Pregunta a `admin-sesion` si hay sesión                                  | `Gestion.jsx`                          |
| Sesión vencida en el medio                    | Cualquier 401 de un `admin-*` vuelve al login con un aviso                                                                                      | `api.js`, `Gestion.jsx`                |
| Token de recuperación en el historial         | Se lee del fragmento (`#token=`), viaja solo en el cuerpo del pedido y, al usarlo, se borra de la barra de direcciones (`history.replaceState`) | `Acceso.jsx`                           |
| Contraseñas que el navegador autocompleta mal | `autocomplete="current-password"` / `"new-password"`, para que el gestor de contraseñas no ofrezca la vieja al cambiarla                        | `Acceso.jsx`, `Cuenta.jsx`             |
| Borrar por error                              | Eliminar pide confirmación y ofrece pasar a borrador como alternativa (especificación)                                                          | `FormProducto.jsx`                     |
| Doble envío                                   | Los botones se desactivan mientras se guarda; el − y + de stock esperan la respuesta antes del próximo toque                                    | `componentes.jsx`, `Productos.jsx`     |
| El panel en buscadores                        | `<meta name="robots" content="noindex">`, además del encabezado y `robots.txt`                                                                  | `Gestion.jsx`                          |
| Peso y exposición del código del panel        | Se carga aparte (`React.lazy`), con su propio CSS. Igual, ver el código del panel no da acceso a nada: todo lo protege el servidor              | `App.jsx`                              |

### Etapa 6 (fotos con Cloudinary)

| Riesgo                                       | Medida                                                                                                                                                                                                                          | Dónde                                       |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| Que cualquiera suba fotos a la cuenta        | **Subida firmada.** La firma la da `/api/cloudinary-firma`, que exige sesión. La carpeta y los formatos van **dentro** de lo firmado: si el navegador los cambia, Cloudinary rechaza la subida. La firma vence a los 10 minutos | `_lib/cloudinary.js`, `cloudinary-firma.js` |
| Robo de la clave secreta                     | `CLOUDINARY_API_SECRET` solo se usa en el servidor; un test verifica que la respuesta de la firma no la incluye                                                                                                                 | `_lib/cloudinary.js`, `cloudinary.test.js`  |
| Colgar en un producto una foto ajena o falsa | Cada foto nueva se verifica contra la API de Cloudinary: tiene que existir, estar en `nacar-atelier/productos/`, ser imagen y pesar menos de 10 MB. URL y medidas se toman de Cloudinary, no del pedido                         | `verificarFoto()`, `admin-productos.js`     |
| Ubicación GPS de la dueña en las fotos       | El panel redibuja la foto en un canvas y la vuelve a codificar: se pierden los metadatos EXIF (incluido el GPS) antes de subirla                                                                                                | `src/gestion/subirFotos.js`                 |
| Archivos que no son fotos o enormes          | El panel acepta solo imágenes de hasta 25 MB y las comprime; Cloudinary solo acepta los formatos firmados                                                                                                                       | `subirFotos.js`, `_lib/cloudinary.js`       |
| Producto apuntando a fotos borradas          | Al quitar fotos, primero se guarda el producto y **después** se borran de Cloudinary. Al eliminar un producto, al revés: primero las fotos y, si falla, el producto no se borra                                                 | `admin-productos.js`                        |
| Fotos huérfanas ocupando el plan gratis      | `npm run limpiar-fotos` las lista (y con `--borrar` las borra). Ignora las de menos de 24 horas, por si es una subida en curso                                                                                                  | `scripts/limpiar-fotos.js`                  |
| CSP                                          | Ya permitía la subida (`connect-src https://api.cloudinary.com`) y las fotos (`img-src https://res.cloudinary.com`)                                                                                                             | `vite.config.js`                            |

### Etapa 8 (cierre)

| Riesgo                                        | Medida                                                                                                                                                  | Dónde                                  |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| Subir código roto o con una medida aflojada   | La CI corre lint, formato, los tests (incluidos los de seguridad y la CSP), el build y los e2e en cada push a `develop` y en cada pull request a `main` | `.github/workflows/ci.yml`             |
| Que la CI pueda modificar el repo             | `permissions: contents: read`: el token de la CI solo puede leer                                                                                        | `ci.yml`                               |
| Claves reales en la CI                        | La CI no usa ningún secreto: la base es en memoria, Cloudinary se reemplaza por valores falsos y `JWT_SECRET` se genera al azar en cada corrida         | `scripts/servidor-e2e.js`              |
| Perder los datos (Atlas M0 no hace respaldos) | `npm run respaldar` exporta en EJSON (conserva ids, fechas y tipos). `restaurar` exige `--confirmar` y una base vacía: nunca pisa datos                 | `scripts/respaldar.js`, `restaurar.js` |
| Respaldos con hashes de contraseña en el repo | `respaldos/` está en `.gitignore`. El respaldo incluye `admins` (hash bcrypt, no la contraseña), así que se guarda en un lugar privado                  | `.gitignore`                           |
| Usuario de Atlas con demasiados permisos      | El deploy indica un usuario con `readWrite` solo sobre la base de la tienda, nunca _Atlas admin_                                                        | `docs/deploy.md`                       |
| Mismo `JWT_SECRET` en local y en producción   | El deploy indica generar uno nuevo para Netlify: una cookie firmada en local no sirve en producción                                                     | `docs/deploy.md`                       |

### Checklist de la especificación

| Prueba                                                               | Estado                                                                                                                                                                                    | Test automático                                      |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Login con `{"usuario": {"$ne": null}}` da 400                        | ✅                                                                                                                                                                                        | `admin-login.test.js`                                |
| Cada endpoint `admin-*` sin cookie da 401                            | ✅ en los que exigen sesión: `admin-sesion`, `admin-password` y los 6 de gestión, en todos sus métodos. `admin-login`, `admin-logout` y `admin-recuperar` no la exigen, por su naturaleza | `admin-sesion.test.js`, `admin-seguridad.test.js`    |
| Seis intentos fallidos: el sexto da 429                              | ✅                                                                                                                                                                                        | `admin-login.test.js`                                |
| Sin claves en el repo (`git grep -i secret`)                         | ✅ Solo aparecen nombres de variables y valores de test. `.env` nunca se commiteó (`git log --all -- .env` no muestra nada), y ningún valor real del `.env` aparece en archivos del repo  | —                                                    |
| Encabezados en securityheaders.com                                   | Pendiente: se revisa después del deploy (ver [deploy.md](deploy.md))                                                                                                                      | —                                                    |
| `<script>alert(1)</script>` como nombre de producto se ve como texto | ✅ La API lo guarda tal cual y la tienda lo muestra como texto, sin crear ningún `<script>`                                                                                               | `admin-productos.test.js`, `tienda-paginas.test.jsx` |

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

`npm audit --omit=dev` (solo lo que va a producción): **0 vulnerabilidades** (diciembre de 2026).

## Pendiente

Después del deploy: securityheaders.com y el resto de la revisión de [deploy.md](deploy.md#6-revisión-después-de-publicar).
