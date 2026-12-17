# API

> Se actualiza en cada etapa. Última: **etapa 2 (endpoints públicos)**. Los de administración llegan en las etapas 3 y 4.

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

| Campo            | Detalle                                                                                               |
| ---------------- | ----------------------------------------------------------------------------------------------------- |
| `coleccion`      | `{ id, nombre, slug }` o `null`                                                                       |
| `precioFinal`    | Con el descuento vigente, redondeado a la centena. Si no hay descuento, es igual a `precio`           |
| `descuento`      | Solo si está vigente; si no, `null`. `hasta` puede ser `null` (sin fecha de fin)                      |
| `disponibilidad` | `disponible`, `ultimas` (stock ≤ umbral), `agotado` o `consultar` (la dueña eligió no mostrar estado) |
| `etiquetas`      | Algunas de `nuevo`, `oferta`, `waterproof`, `ultimas`, `agotado`, en ese orden                        |
| `fotos`          | Ordenadas. Vacío mientras el producto no tenga fotos (la tienda muestra una foto de muestra)          |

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

## Probar a mano

Con `npm run db:local` y `npm run dev` corriendo:

```bash
curl "http://localhost:8888/api/productos?categoria=aros"
curl "http://localhost:8888/api/producto?slug=collar-de-agata-natural"
```

También se puede abrir cada URL directo en el navegador.
