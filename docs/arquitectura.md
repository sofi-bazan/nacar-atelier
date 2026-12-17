# Arquitectura

> Se actualiza en cada etapa. Última: **etapa 6 (fotos con Cloudinary)**.

## Vista general

```text
Clienta (celular, desde Instagram)
   │
   ▼
Netlify ─── sitio estático (React, carpeta dist/)
   │
   ├── /api/*  ──►  Netlify Functions (Node.js) ──► MongoDB Atlas  (datos)
   │                         │
   │                         └──► Cloudinary (firma y borrado de fotos)
   │                         └──► Resend (mail de recuperación)
   │
   └── fotos ◄── Cloudinary (las fotos se cargan directo desde Cloudinary)
```

- **Front:** React + Vite. Es un sitio estático: Netlify sirve los archivos de `dist/`, y React Router maneja las rutas en el navegador. La redirección `/*` → `/index.html` de `netlify.toml` es la que permite abrir directamente una URL como `/producto/algo`.
- **API:** cada archivo de `netlify/functions/` es un endpoint. La redirección `/api/*` → `/.netlify/functions/:splat` hace que, por ejemplo, `/api/productos` llegue a `productos.js`.
- **Panel:** vive en el mismo sitio, en `/gestion`, pero su código se descarga aparte (`React.lazy`). Vite lo empaqueta en un archivo propio (`Gestion-*.js`) que la tienda nunca pide.

## Carpetas

| Carpeta                   | Contenido                                                                                                                                                                                                                                   |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/tienda/`             | Páginas y componentes que ven las clientas                                                                                                                                                                                                  |
| `src/gestion/`            | Panel de administración (carga diferida)                                                                                                                                                                                                    |
| `src/compartido/`         | Componentes comunes (iconos, separador)                                                                                                                                                                                                     |
| `src/estilos/`            | `variables.css` (colores, fuentes y espacios de la marca) y `base.css`                                                                                                                                                                      |
| `netlify/functions/`      | La API                                                                                                                                                                                                                                      |
| `netlify/functions/_lib/` | Código compartido de la API. Netlify no publica sus archivos como endpoints: dentro de una subcarpeta solo lo sería un `index.js` o un archivo con el mismo nombre que la carpeta. El `_` es una convención para que se note que es interno |
| `scripts/`                | Scripts de consola: base local, índices, datos de prueba, crear admin, fotos, respaldos y servidor e2e                                                                                                                                      |
| `scripts/lib/`            | Código compartido de los scripts y los tests: esquemas, preparación de la base y datos de prueba                                                                                                                                            |
| `tests/`                  | `unit/`, `integracion/` y `e2e/`                                                                                                                                                                                                            |

## Cómo responde un pedido a la API

Por ejemplo, `GET /api/productos?categoria=aros`:

```text
1. netlify.toml reescribe /api/productos → /.netlify/functions/productos
2. productos.js (handler):
   a. ¿Es GET?                       no → 405         (_lib/respuestas.js)
   b. Lee y valida los parámetros    mal → 400         (_lib/validacion.js)
   c. obtenerDb(): reusa la conexión si el contenedor está tibio  (_lib/db.js)
   d. Lee materiales, colecciones y configuración en paralelo     (_lib/catalogo.js)
   e. Consulta productos publicados con los filtros (usa índices)
   f. Arma cada producto público: precio final, disponibilidad,
      etiquetas, solo campos permitidos         (_lib/catalogo.js + _lib/precios.js)
   g. Ordena y responde 200 con JSON
   Si algo falla en c–g → 500 genérico, detalle al log
```

**Reglas de negocio en el servidor:** precio final, disponibilidad y etiquetas se calculan en `_lib/precios.js` en cada pedido y no se guardan, así nunca quedan desactualizados. Son funciones puras (reciben la fecha actual como parámetro) con tests unitarios.

**Bases de datos según dónde se corra:**

| Dónde                    | Base                                                                |
| ------------------------ | ------------------------------------------------------------------- |
| Tu compu (`npm run dev`) | MongoDB local de `npm run db:local` (puerto 27018)                  |
| Tests                    | Un MongoDB en memoria por archivo de test, que se borra al terminar |
| Tests e2e                | Un MongoDB en memoria propio (`scripts/servidor-e2e.js`)            |
| Producción (Netlify)     | MongoDB Atlas                                                       |

Todos usan los mismos validadores e índices, porque todos pasan por `scripts/lib/preparar-base.js`.

## Cómo funciona la sesión de la administradora

```text
LOGIN
Panel ── POST /api/admin-login { usuario, password } ──► admin-login.js
                                                         ├─ ¿5 fallos recientes? → 429
                                                         ├─ bcrypt.compare (o hash señuelo)
                                                         ├─ mal → anota el intento → 401
                                                         └─ bien → firma JWT { sub: id, v: versionSesion }
Panel ◄── 200 + Set-Cookie: nacar_sesion=<JWT>; HttpOnly; Secure; SameSite=Strict

CADA PEDIDO AL PANEL
Panel ── GET /api/admin-... (la cookie viaja sola) + X-Requested-With ──► requerirSesion()
                                                         ├─ firma y vencimiento del JWT  → si no, 401
                                                         ├─ admin existe y v == versionSesion → si no, 401
                                                         └─ X-Requested-With y Origin   → si no, 403
```

- **La sesión no se guarda en la base:** todo lo necesario viaja firmado en el JWT. La base solo se consulta para comprobar `versionSesion`, que es lo que permite cerrar todas las sesiones al cambiar la contraseña.
- **El panel no puede leer la cookie** (es `HttpOnly`). Para saber si hay sesión, pregunta a `GET /api/admin-sesion`.
- **Recuperación:** `admin-recuperar` genera un token aleatorio, guarda su hash y manda por mail (Resend) el link `/gestion/recuperar#token=…`. Con ese token, el mismo endpoint guarda la contraseña nueva.

## Endpoints de gestión

Los seis endpoints de gestión (`admin-productos`, `admin-stock`, `admin-descuentos`, `admin-colecciones`, `admin-materiales` y `admin-configuracion`) se arman igual:

```js
export default crearHandlerAdmin({ GET: listar, POST: crear, PATCH: editar })
```

`crearHandlerAdmin()` (`_lib/admin.js`) hace, en este orden:

1. ¿El endpoint acepta ese método? Si no, **405**.
2. `requerirSesion()`: si no hay sesión, **401**; si el pedido no viene del panel, **403**.
3. Llama a la función del método con `{ req, db, admin, context }`.
4. Si algo falla, **500** genérico y el detalle al log.

Cada función valida su cuerpo con `leerYValidar(req, esquema)` y su `?id=` con `leerId(req)`.

**Lógica compartida del panel** en `_lib/productos.js`:

- `productoAdmin()`: el producto completo, con stock y estado, que la tienda no ve;
- el slug único;
- el orden de destacados;
- el fin del día para los descuentos;
- las alertas de stock.

## Rutas del front

| Ruta              | Página                                                                        | Datos que pide                                                      |
| ----------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `/`               | Inicio: portada, destacados, colecciones, novedades                           | `/api/productos?destacados=1`, `/api/productos`, `/api/colecciones` |
| `/catalogo`       | Catálogo con filtros en la URL (`?categoria=&material=&coleccion=&q=&orden=`) | `/api/productos` (opciones) y `/api/productos?<filtros>`            |
| `/producto/:slug` | Ficha                                                                         | `/api/producto?slug=`                                               |
| `/lista`          | Lista de consulta                                                             | `/api/productos` (sin caché, para actualizar precios)               |
| `/cuida-tu-joya`  | Cuidados y fichas de materiales                                               | `/api/materiales`                                                   |
| `/como-comprar`   | Pasos, pagos, envíos, cambios y contacto                                      | —                                                                   |
| `/nosotras`       | La marca                                                                      | —                                                                   |
| `*`               | Página no encontrada                                                          | —                                                                   |
| `/gestion/*`      | Panel (provisorio hasta la etapa 7)                                           | —                                                                   |

Todas las de la tienda están dentro de `LayoutTienda` (encabezado, pie y botón flotante de consultas). El panel no lo usa. Además, todas piden `/api/configuracion` una sola vez, desde `ProveedorTienda`.

## Cómo está armado el front de la tienda

```text
App.jsx (rutas)
└─ LayoutTienda
   └─ ProveedorTienda ─── ContextoConfiguracion: { whatsapp, instagram, textos }
      │                └─ ContextoLista: { items, agregar, cambiarCantidad, quitar, vaciar, actualizar }
      ├─ Encabezado (marca, navegación, "Mi lista (n)")
      ├─ <Outlet />  ← la página de la ruta
      ├─ Pie (contacto, pagos)
      └─ BotonConsulta (flotante: "Escribinos" o "Mi lista")
```

| Pieza                          | Archivo                            | Para qué                                                       |
| ------------------------------ | ---------------------------------- | -------------------------------------------------------------- |
| `pedirJson`, `pedirConCache`   | `src/compartido/api.js`            | Pedidos a la API, con errores en español y caché de 1 minuto   |
| `useDatos(ruta)`               | `src/compartido/useDatos.js`       | Cargar datos en un componente: `{ datos, error, cargando }`    |
| `useConfiguracion`, `useLista` | `src/tienda/contexto/useTienda.js` | Leer los contextos                                             |
| Lista guardada                 | `src/tienda/lista.js`              | `localStorage`, con validación de lo leído                     |
| Mensajes de WhatsApp           | `src/tienda/whatsapp.js`           | Mensaje de una pieza o de la lista, y el link `wa.me`          |
| Textos                         | `src/tienda/textos.js`             | Fijos y por defecto (los editables vienen de la configuración) |
| Estilos                        | `src/tienda/tienda.css`            | Toda la tienda, mobile first                                   |

**La lista de consulta** se guarda en el navegador (`localStorage`, clave `nacar-lista-v1`) y no toca la base. Al abrir `/lista`, se vuelven a pedir los productos para actualizar precios y detectar los agotados o los que ya no están, que no entran en el mensaje.

## Cómo está armado el panel

```text
App.jsx ── /gestion/* (React.lazy: se descarga aparte)
└─ Gestion.jsx
   ├─ ContextoSesion: { usuario, ingresar, salir }
   │    usuario: undefined (consultando) · null (sin sesión) · "duena"
   ├─ /gestion/olvide, /gestion/recuperar  (sin sesión)
   └─ cualquier otra ruta:
        sin sesión → Login
        con sesión → LayoutPanel (barra, menú, pantalla)
             /gestion                  Productos (lista, stock, descuentos)
             /gestion/productos/nuevo  FormProducto (alta)
             /gestion/productos/:id    FormProducto (edición, publicar, eliminar)
             /gestion/destacados       Destacados
             /gestion/colecciones      Colecciones
             /gestion/materiales       Materiales
             /gestion/tienda           Datos de la tienda
             /gestion/cuenta           Cambiar contraseña
```

| Pieza        | Archivo                       | Para qué                                                                                                              |
| ------------ | ----------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `pedirAdmin` | `src/gestion/api.js`          | Pedidos a los `admin-*`, siempre con `X-Requested-With`. Un 401 avisa que venció la sesión y el panel vuelve al login |
| `useCarga`   | `src/gestion/useCarga.js`     | Cargar datos (sin caché) y `recargar()` después de guardar                                                            |
| `useSesion`  | `src/gestion/sesion.js`       | Usuario, `ingresar` y `salir`                                                                                         |
| Componentes  | `src/gestion/componentes.jsx` | `Encabezado`, `Aviso`, `Campo` (etiqueta + ayuda accesibles) y `BotonCargando`                                        |
| Estilos      | `src/gestion/gestion.css`     | Solo viajan con el panel. Reusa clases de `tienda.css`                                                                |

**Indicador de carga:** `src/compartido/componentes/Cargando.jsx` (un círculo dorado que gira y un texto) se usa en toda la tienda y el panel, para que ninguna pantalla quede en blanco mientras espera datos. En las grillas de la tienda se usan esqueletos (`EsqueletoGrilla`).

**La sesión no se lee en el navegador:** la cookie es `HttpOnly`. Al abrir `/gestion`, el panel pregunta a `GET /api/admin-sesion`.

## Cómo funcionan las fotos

```text
SUBIR (panel, por cada foto)
1. comprimirFoto(): en el navegador, a 2000 px y JPEG 85 % (sin EXIF/GPS)
2. POST /api/cloudinary-firma  ──►  firma (solo con sesión)
3. POST https://api.cloudinary.com/v1_1/<nube>/image/upload  (directo, con la firma)
      ◄── public_id
4. PATCH /api/admin-productos?id=…  { fotos: [public_id, …] }
      └─ la API verifica cada foto nueva contra Cloudinary y guarda url/ancho/alto reales

MOSTRAR (tienda)
<img src=".../upload/f_auto,q_auto,c_limit,w_800/…" srcset="…w_600 600w, …w_1200 1200w" sizes="…">
      └─ el navegador elige el ancho justo; Cloudinary lo manda en AVIF/WebP

QUITAR / ELIMINAR
quitar una foto:      guardar el producto → borrar de Cloudinary (si falla, queda huérfana)
eliminar un producto: borrar de Cloudinary → borrar el producto (si falla, no se borra)
```

Las fotos **no pasan por las funciones de Netlify**, que tienen límite de tamaño y de tiempo: van del navegador a Cloudinary. Las fotos de muestra (`/img/…`, `public_id` `demo/…`) no están en Cloudinary: se muestran tal cual y nunca se intentan borrar.

## Diseño

- Los colores, las fuentes y los espacios están en `src/estilos/variables.css` y salen de la sección "Identidad de marca" de la especificación.
- **Accesibilidad de los colores:**
  - El dorado (`#A9875C`) y el taupe (`#8C7259`) no tienen contraste suficiente para texto chico sobre el fondo crema. El dorado se usa solo en líneas e iconos, y el taupe en el logo y en textos grandes.
  - Para los textos secundarios se agregó `--color-texto-suave` (`#6E5642`, contraste 5,9:1).
- **Fuentes:** Cormorant Garamond (títulos), Montserrat (textos) y Great Vibes (acentos manuscritos). Se sirven desde el propio sitio con los paquetes `@fontsource`, solo con el alfabeto latino.
- **Mobile first:** los estilos se escriben para 375 px y se agregan `@media (min-width: …)` para pantallas grandes (40rem: 3 columnas; 56rem: 4 columnas, portada y ficha en dos columnas).
- **Sin menú hamburguesa:** en el celular, la navegación es una fila deslizable siempre visible.
- **Botones de al menos 44 px de alto**, y el botón flotante de consultas siempre a mano.

## Desarrollo local

`npm run dev` corre `netlify dev`, que:

1. levanta Vite en el puerto 5173;
2. levanta las funciones;
3. publica todo junto en el **8888**, con las mismas redirecciones y encabezados que en producción (salvo la CSP, ver [seguridad.md](seguridad.md)).

## Tests de punta a punta y CI

```text
npm run test:e2e
  └─ Playwright (playwright.config.js)
       ├─ webServer: node scripts/servidor-e2e.js
       │    ├─ MongoDB en memoria → preparar-base + datos de prueba + admin "e2e"
       │    └─ netlify dev en :8899 (Vite adentro), Cloudinary falso, JWT al azar
       └─ tests/e2e/*.spec.js en un Chromium tamaño celular (Pixel 7)

GitHub Actions (.github/workflows/ci.yml), en push a develop y PR a main:
  calidad: lint → formato → vitest → build
  e2e (si pasó calidad): instala Chromium → npm run test:e2e
```

Los e2e corren de a uno (`workers: 1`) porque comparten la base: un test que cambia el stock lo deja como estaba al terminar.

## Respaldos

`scripts/respaldar.js` exporta cada colección a `respaldos/<fecha>/<colección>.json` en EJSON canónico (mantiene `ObjectId` y `Date`). `scripts/restaurar.js` hace lo inverso, solo sobre colecciones vacías. La lógica está en `scripts/lib/respaldo.js`, con su test de ida y vuelta.
