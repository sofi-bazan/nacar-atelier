# API

> Se actualiza en cada etapa. Última: **etapa 6 (fotos con Cloudinary)**.

## Convenciones

- Todos los endpoints están bajo `/api/`. Por ejemplo, `/api/productos` corre `netlify/functions/productos.js`.
- Las funciones usan el formato **v2** de Netlify: reciben un `Request` y devuelven un `Response`, los objetos estándar de la web.
- Las respuestas son siempre JSON:
  - si todo sale bien, los datos;
  - si hay un error, `{ "error": "mensaje" }`, con el mensaje en español.
- Al navegador nunca llega el detalle técnico de un error: ese detalle va al log de Netlify.
- Las respuestas llevan `Cache-Control: no-store`, para que un cambio hecho desde el panel se vea al instante.
- Los endpoints `admin-*` exigen la sesión de la administradora (cookie) y el encabezado `X-Requested-With`.

## Códigos de respuesta

| Código | Cuándo                                    |
| ------ | ----------------------------------------- |
| 200    | OK                                        |
| 201    | Se creó algo (por ejemplo, un producto)   |
| 400    | Los datos enviados no son válidos         |
| 401    | Falta la sesión o venció                  |
| 403    | El pedido no viene del panel (CSRF)       |
| 404    | No existe (producto, colección, etc.)     |
| 405    | Método HTTP no permitido en ese endpoint  |
| 409    | Conflicto (por ejemplo, un slug repetido) |
| 429    | Demasiados intentos (login)               |
| 500    | Error interno (mensaje genérico)          |

## Endpoints públicos

Todos aceptan solo `GET`. Cualquier otro método responde **405** con el encabezado `Allow: GET`.

### `GET /api/productos`

El catálogo: los productos **publicados** (nunca los borradores). Todos los parámetros son opcionales y se pueden combinar.

| Parámetro    | Valores                                                | Ejemplo                 |
| ------------ | ------------------------------------------------------ | ----------------------- |
| `categoria`  | `anillos`, `pulseras`, `collares`, `aros`              | `?categoria=aros`       |
| `material`   | id del material (24 caracteres hexadecimales)          | `?material=6b23...46c6` |
| `coleccion`  | slug de la colección                                   | `?coleccion=naturaleza` |
| `q`          | texto a buscar, de 2 a 60 caracteres                   | `?q=collar%20perlas`    |
| `orden`      | `recientes` (por defecto), `precio-asc`, `precio-desc` | `?orden=precio-asc`     |
| `destacados` | `1`: solo los destacados, en el orden elegido          | `?destacados=1`         |

Detalles:

- **Parámetros desconocidos** (por ejemplo, `?utm_source=instagram`) se ignoran. Un parámetro vacío (`?q=`) es lo mismo que no mandarlo.
- **Orden si no se pide uno:** con `destacados=1`, el orden de los destacados; con `q`, por relevancia (primero los que tienen más palabras buscadas); si no, los más recientes primero.
- **Los agotados van siempre al final**, en cualquier orden (decisión de la dueña).
- **El orden por precio usa el precio final**, ya con el descuento aplicado.
- **La búsqueda** mira el nombre (que pesa más) y la descripción. No distingue mayúsculas ni tildes, y encuentra singulares y plurales ("collares" encuentra "collar"). Las palabras vacías ("de", "con", "la") se ignoran.
- **Una colección inexistente** o una búsqueda con solo palabras vacías devuelven `[]`, no un error.
- **No hay paginación:** el catálogo tiene entre 60 y 70 productos, así que se devuelven todos de una vez.

**Respuesta 200:** un array de productos con esta forma:

```json
{
  "id": "6b23172c14fd85a7305b46dc",
  "slug": "cadena-laminada-en-oro-con-dije-de-dona",
  "nombre": "Cadena laminada en oro con dije de dona",
  "frase": "",
  "categoria": "collares",
  "material": { "id": "6b23...46c6", "nombre": "Laminado en oro 18K" },
  "coleccion": null,
  "precio": 22000,
  "precioFinal": 17600,
  "descuento": { "porcentaje": 20, "hasta": "2026-12-26T22:56:44.189Z" },
  "disponibilidad": "disponible",
  "etiquetas": ["oferta"],
  "waterproof": false,
  "fotos": [{ "url": "https://res.cloudinary.com/...", "ancho": 2000, "alto": 2000 }]
}
```

| Campo            | Detalle                                                                                                                                              |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `coleccion`      | `{ id, nombre, slug }` o `null`                                                                                                                      |
| `precioFinal`    | Con el descuento vigente, redondeado a la centena. Si no hay descuento, es igual a `precio`                                                          |
| `descuento`      | Solo si está vigente; si no, `null`. `hasta` puede ser `null` (sin fecha de fin)                                                                     |
| `disponibilidad` | `disponible`, `ultimas` (stock ≤ umbral), `agotado` o `consultar` (la dueña eligió no mostrar estado)                                                |
| `etiquetas`      | Algunas de `nuevo`, `oferta`, `waterproof`, `ultimas`, `agotado`, en ese orden                                                                       |
| `fotos`          | Ordenadas: `{ url, ancho, alto }`. La `url` es de Cloudinary o, en los productos de prueba, `/img/muestra-nacar.jpeg` (la foto de muestra del sitio) |

**Errores:** **400** si un filtro no es válido; por ejemplo, `{"error": "categoria: Opción inválida: ..."}`.

### `GET /api/producto?slug=...`

La ficha de un producto publicado.

- **200:** lo mismo que un elemento de `/api/productos`, con estos dos cambios:
  - suma `descripcion` (texto plano);
  - en `material` trae la ficha completa: `{ id, nombre, durabilidad, color, resistenciaAgua, idealPara, cuidados }`.
- **400:** falta `slug` o no tiene formato de slug (minúsculas, números y guiones simples).
- **404:** no existe o es un **borrador**. Las dos situaciones responden igual, para no revelar qué hay cargado.

### `GET /api/colecciones`

**200** con `[{ id, nombre, slug, descripcion, orden }]`, ordenadas por `orden`.

### `GET /api/materiales`

**200** con `[{ id, nombre, durabilidad, color, resistenciaAgua, idealPara, cuidados }]`, en orden alfabético en español.

### `GET /api/configuracion`

**200** con `{ whatsapp, instagram, textos }`:

- `whatsapp` está en formato internacional, solo dígitos (`5492612508683`), listo para armar `https://wa.me/<número>`;
- el umbral de "Últimas unidades" **no** se devuelve, porque solo lo usa el servidor.

## Endpoints de autenticación

### Cómo los llama el panel

Todos los endpoints `admin-*` esperan el pedido así:

```js
fetch('/api/admin-login', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json', // obligatorio en los POST
    'X-Requested-With': 'fetch', // obligatorio en los que exigen sesión
  },
  body: JSON.stringify({ usuario, password }),
  // La cookie de sesión viaja sola (mismo sitio), no hay que tocarla.
})
```

- **Cuerpo:** JSON de hasta 10 KB. Si no es JSON, o trae claves de más, responde **400**.
- **Sesión:** una cookie `nacar_sesion` (`HttpOnly`, `Secure`, `SameSite=Strict`) que dura 8 horas. JavaScript no la puede leer: para saber si hay sesión, el panel llama a `/api/admin-sesion`.
- **Endpoints que exigen sesión:** primero verifican la cookie (si falla, **401**) y después que el pedido venga del panel (si falla, **403**). Para venir del panel, tiene que traer `X-Requested-With`, y el `Origin`, si lo trae, tiene que ser `URL_SITIO`. Un 401 además borra la cookie.

### `POST /api/admin-login`

**Cuerpo:** `{ usuario, password }`. El usuario no distingue mayúsculas ni espacios alrededor.

| Respuesta | Cuándo                                                                                                              |
| --------- | ------------------------------------------------------------------------------------------------------------------- |
| 200       | `{ usuario }` + `Set-Cookie` con la sesión                                                                          |
| 400       | Pedido inválido (incluye `{"usuario": {"$ne": null}}`)                                                              |
| 401       | `"Usuario o contraseña incorrectos."`, el mismo mensaje exista o no el usuario                                      |
| 429       | 5 fallos en 15 minutos desde la misma IP y usuario. Trae `Retry-After: 900`. Bloquea incluso la contraseña correcta |

Un login correcto borra los fallos anteriores.

### `POST /api/admin-logout`

Sin cuerpo. Responde **200** `{ ok: true }` con la cookie vencida. No exige sesión. Cierra la sesión solo en ese navegador: para cerrar todas, hay que cambiar la contraseña.

### `GET /api/admin-sesion`

Exige sesión. Responde **200** `{ usuario }`, **401** o **403**.

### `POST /api/admin-password`

Exige sesión. **Cuerpo:** `{ actual, nueva }`.

| Respuesta | Cuándo                                                                             |
| --------- | ---------------------------------------------------------------------------------- |
| 200       | `{ ok: true }` + una cookie de sesión nueva. **Cierra las demás sesiones**         |
| 400       | La actual es incorrecta, o la nueva no cumple las reglas o es igual a la actual    |
| 401 / 403 | Sin sesión / no viene del panel                                                    |
| 429       | 5 contraseñas actuales incorrectas en 15 minutos (comparte el límite con el login) |

**Reglas de la contraseña nueva:** de 10 a 72 caracteres; la ñ y las letras con tilde cuentan doble, porque bcrypt mide en bytes. No puede ser solo espacios.

### `POST /api/admin-recuperar`

No exige sesión. Tiene dos acciones.

**1. Pedir el mail:** `{ "accion": "solicitar", "usuario": "..." }`

- Responde **siempre 200** con el mismo mensaje, exista o no el usuario.
- Si existe, manda a `MAIL_RECUPERACION` un link `URL_SITIO/gestion/recuperar#token=…` que vence en **30 minutos** y sirve **una sola vez**. Un pedido nuevo invalida el anterior.
- El mail se envía en segundo plano. Si falla, el error queda en el log y la respuesta no cambia.
- **429** con más de 3 pedidos en 15 minutos desde la misma IP.

**2. Elegir la contraseña nueva:** `{ "accion": "restablecer", "token": "...", "nueva": "..." }`

- **200** si el token es válido. Guarda la contraseña, **cierra todas las sesiones** y desbloquea la cuenta si estaba bloqueada por intentos. No inicia sesión: después hay que loguearse.
- **400** si el link no es válido, ya se usó o venció, o si la contraseña nueva no cumple las reglas.

## Endpoints de gestión

Todos exigen sesión y que el pedido venga del panel, igual que `admin-sesion`. Si no, responden **401** o **403**. Los que identifican un elemento lo reciben en la URL como `?id=`; un id mal formado da **400** y uno inexistente, **404**. Todos los cuerpos rechazan claves de más.

### `/api/admin-productos`

| Método   | Ruta                   | Qué hace                                                                                     |
| -------- | ---------------------- | -------------------------------------------------------------------------------------------- |
| `GET`    | `/api/admin-productos` | Todos los productos, borradores incluidos: `{ productos, resumen: { agotados, stockBajo } }` |
| `GET`    | `?id=…`                | Un producto                                                                                  |
| `POST`   |                        | Crear. **201** con el producto                                                               |
| `PATCH`  | `?id=…`                | Editar, publicar (`estado: 'publicado'`) o pasar a borrador                                  |
| `PUT`    |                        | Elegir los destacados y su orden: `{ destacados: [id, id, …] }`                              |
| `DELETE` | `?id=…`                | Eliminar el producto y sus fotos                                                             |

**Campos de un producto** (al crear son obligatorios `nombre`, `categoria`, `materialId` y `precio`; al editar, cualquiera, al menos uno):

| Campo                | Tipo y reglas                              | Por defecto al crear                       |
| -------------------- | ------------------------------------------ | ------------------------------------------ |
| `nombre`             | Texto de 3 a 80                            | —                                          |
| `frase`              | Texto hasta 120                            | `''`                                       |
| `descripcion`        | Texto plano hasta 600                      | `''`                                       |
| `categoria`          | `anillos`, `pulseras`, `collares` o `aros` | —                                          |
| `materialId`         | Id de un material existente                | —                                          |
| `coleccionId`        | Id de una colección existente, o `null`    | `null`                                     |
| `precio`             | Entero de 1 a 10.000.000                   | —                                          |
| `stock`              | Entero de 0 a 10.000                       | `0`                                        |
| `modoDisponibilidad` | `automatico` o `consultar`                 | `automatico`                               |
| `estado`             | `borrador` o `publicado`                   | `borrador` (al crear no se puede publicar) |
| `waterproof`         | Booleano                                   | El `waterproofPorDefecto` del material     |
| `destacado`          | Booleano                                   | `false`                                    |

**Reglas:**

- **El slug** se genera del nombre (con `-2`, `-3`… si ya existe). Sigue al nombre mientras el producto **nunca se publicó**; después queda fijo, porque su link pudo haberse compartido.
- **Publicar exige al menos una foto:** si no la tiene, **400**. La primera publicación guarda `publicadoEn` (la fecha de la etiqueta "Nuevo"). Si vuelve de borrador, la conserva.
- **Destacados:** marcar `destacado: true` lo pone al final de la lista; desmarcarlo le quita el orden. El `PUT` define la lista completa: los que no vienen dejan de ser destacados.
- **Eliminar:** primero borra las fotos de Cloudinary. Si eso falla, responde **500** y el producto **no** se borra.
- **Nombre repetido** en dos altas simultáneas: **409**.

**El producto que devuelve el panel** incluye todo lo de la tienda, más:

- `stock`, `estado`, `modoDisponibilidad`, `ordenDestacado`, `publicadoEn`, `creadoEn` y `actualizadoEn`;
- `materialId` y `coleccionId`;
- `fotos` con su `publicId`;
- `descuento` tal como está guardado, aunque esté vencido, con `vigente: true/false`;
- `alerta`: `agotado`, `stock-bajo` o `null` (solo en los publicados).

### Fotos de un producto

Las fotos se cambian con el mismo `PATCH /api/admin-productos?id=…`, mandando `fotos`: la **lista completa** de `public_id`, en orden. La primera es la principal.

```json
{ "fotos": ["nacar-atelier/productos/abc123", "nacar-atelier/productos/def456"] }
```

- **Las que ya tenía** se conservan tal cual, con su nuevo orden.
- **Las nuevas** se verifican contra Cloudinary: tienen que existir, estar en `nacar-atelier/productos/`, ser una imagen y pesar menos de 10 MB. La `url`, el `ancho` y el `alto` se toman de Cloudinary, no del pedido.
- **Las que no vienen** se borran de Cloudinary **después** de guardar. Si ese borrado falla, el producto igual queda guardado y el error va al log; la foto queda huérfana y la limpia `npm run limpiar-fotos`.
- **400 si:**
  - hay más de 5 fotos o alguna repetida;
  - un `public_id` no tiene el formato esperado;
  - se intenta agregar una foto de muestra (`demo/…`) que el producto no tenía;
  - Cloudinary no reconoce una foto;
  - un producto **publicado** quedaría sin fotos.

### `POST /api/cloudinary-firma`

Exige sesión. Devuelve los datos firmados para subir **una** foto directo a Cloudinary:

```json
{
  "nube": "…",
  "clave": "…",
  "timestamp": 1797524557,
  "folder": "nacar-atelier/productos",
  "allowed_formats": "jpg,jpeg,png,webp,heic,heif",
  "firma": "…",
  "venceEn": 600
}
```

El panel manda la foto a `https://api.cloudinary.com/v1_1/<nube>/image/upload` con `file`, `api_key` (= `clave`), `timestamp`, `folder`, `allowed_formats` y `signature` (= `firma`). Si cualquiera de esos datos cambia, la firma no coincide y Cloudinary rechaza la subida. La clave **secreta** nunca sale del servidor.

### `POST /api/admin-stock`

**Cuerpo:** `{ id, cambio }`. `cambio` es un entero entre -1000 y 1000, distinto de 0: `1` y `-1` para los botones, u otra cantidad, por ejemplo cuando llega mercadería.

- **200** `{ id, stock, disponibilidad, alerta }`.
- **409** si el stock quedaría negativo.
- El cambio es **atómico**: varios toques a la vez no se pisan.

### `POST /api/admin-descuentos`

**Cuerpo:** `{ ids: [...], descuento }`, con `descuento` en uno de estos formatos:

- `{ porcentaje: 1–90, hasta: "AAAA-MM-DD" }`: vale hasta las 23:59 de ese día, hora de Argentina;
- `{ porcentaje, hasta: null }`: no vence;
- `null`: quita el descuento.

Respuestas:

- **200** `{ actualizados }`.
- **400** si la fecha ya pasó o no existe, o si algún id no existe. En ese caso no se aplica a ninguno.

### `/api/admin-colecciones`

| Método   | Qué hace                                                                              |
| -------- | ------------------------------------------------------------------------------------- |
| `GET`    | Todas, en orden, con `cantidadProductos`                                              |
| `POST`   | Crear `{ nombre, descripcion? }`: va al final. Nombre repetido: **409**               |
| `PATCH`  | `?id=…` Cambiar nombre o descripción. **El slug no cambia**                           |
| `PUT`    | Reordenar: `{ orden: [todas las ids] }`. Si falta alguna, **400**                     |
| `DELETE` | `?id=…` Eliminar. Sus productos quedan sin colección: `{ ok, productosSinColeccion }` |

### `/api/admin-materiales`

| Método   | Qué hace                                                                                                                                                                                           |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`    | Todos, con su ficha, `waterproofPorDefecto` y `cantidadProductos`                                                                                                                                  |
| `POST`   | Crear (`nombre` obligatorio; `durabilidad`, `color`, `resistenciaAgua`, `idealPara`, `cuidados` y `waterproofPorDefecto` opcionales). Nombre repetido, aunque cambien mayúsculas o tildes: **409** |
| `PATCH`  | `?id=…` Editar                                                                                                                                                                                     |
| `DELETE` | `?id=…` Eliminar. Si algún producto lo usa, **409** con cuántos                                                                                                                                    |

### `/api/admin-configuracion`

- **`GET`:** `{ whatsapp, instagram, umbralUltimasUnidades, textos }`.
- **`PATCH`:** cualquiera de esos campos, al menos uno.
  - `whatsapp` se acepta como lo escriba la dueña (`"261 250-8683"`, `"+54 9 261…"`) y se guarda en el formato de wa.me (`5492612508683`).
  - `instagram` acepta el usuario con `@` o la URL del perfil.
  - `umbralUltimasUnidades` va de 0 a 10; con 0, se apaga "Últimas unidades".
  - `textos` es `{ nombre: texto }` y se **combina** con los que ya había.

## Probar a mano

Con `npm run db:local` y `npm run dev` corriendo:

```bash
curl "http://localhost:8888/api/productos?categoria=aros"
curl "http://localhost:8888/api/producto?slug=collar-de-agata-natural"
```

También se puede abrir cada URL directo en el navegador.

Para los de autenticación, en Git Bash (`-c` guarda la cookie en un archivo y `-b` la manda, como haría el navegador):

```bash
H=(-H "Content-Type: application/json" -H "X-Requested-With: fetch" -H "Origin: http://localhost:8888")
curl -c cookie.txt "${H[@]}" -d '{"usuario":"TU_USUARIO","password":"TU_CONTRASEÑA"}' http://localhost:8888/api/admin-login
curl -b cookie.txt "${H[@]}" http://localhost:8888/api/admin-sesion
rm cookie.txt
```
