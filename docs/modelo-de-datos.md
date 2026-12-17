# Modelo de datos

> Se actualiza en cada etapa. Última: **etapa 6**. Están implementadas las seis colecciones de la especificación.

El diseño de referencia está en la sección "Modelo de datos en MongoDB" de [especificacion.md](especificacion.md). Este documento describe lo que efectivamente quedó implementado, y las diferencias con la especificación.

## Dónde está definido

| Qué                        | Archivo                                                     |
| -------------------------- | ----------------------------------------------------------- |
| Validadores `$jsonSchema`  | `scripts/lib/esquemas.js`                                   |
| Colecciones e índices      | `scripts/lib/preparar-base.js`                              |
| Validación en la API (Zod) | `netlify/functions/_lib/validacion.js`                      |
| Datos de prueba            | `scripts/datos-prueba.json` + `scripts/lib/datos-prueba.js` |

Los validadores rechazan cualquier documento mal formado, aunque se escriba salteándose la API (código de error **121** de MongoDB). Además, `additionalProperties: false` impide guardar campos que no estén definidos.

## Diagrama

```text
┌──────────────────────────────┐        ┌─────────────────────────┐
│ productos                    │        │ materiales              │
│──────────────────────────────│        │─────────────────────────│
│ _id            ObjectId      │   ┌───►│ _id                     │
│ slug           string único  │   │    │ nombre (único)          │
│ nombre, frase, descripcion   │   │    │ durabilidad, color      │
│ categoria      enum          │   │    │ resistenciaAgua         │
│ materialId ────────────────────┘    │ idealPara, cuidados     │
│ coleccionId ─────────────────────┐  │ waterproofPorDefecto    │
│ precio, stock  int           │   │  └─────────────────────────┘
│ descuento {porcentaje,hasta} │   │  ┌─────────────────────────┐
│ modoDisponibilidad, estado   │   │  │ colecciones             │
│ waterproof, destacado        │   │  │─────────────────────────│
│ ordenDestacado               │   └─►│ _id                     │
│ fotos: [ {publicId, url,     │      │ nombre, slug (único)    │
│          ancho, alto, orden} ]│      │ descripcion, orden      │
│ publicadoEn, creadoEn,       │      └─────────────────────────┘
│ actualizadoEn                │      ┌─────────────────────────┐
└──────────────────────────────┘      │ configuracion (1 doc)   │
   fotos: EMBEBIDAS (van dentro)      │ _id: "tienda"           │
   material y colección: REFERENCIAS  │ whatsapp, instagram     │
                                      │ textos, umbral...       │
                                      └─────────────────────────┘
```

## Colecciones

### `productos`

Los campos son los de la especificación. Restricciones que pone el validador:

| Campo                                          | Regla                                                                            |
| ---------------------------------------------- | -------------------------------------------------------------------------------- |
| `slug`                                         | Minúsculas, números y guiones simples; máximo 100. Único                         |
| `nombre`                                       | 3 a 80 caracteres                                                                |
| `frase`                                        | Hasta 120 caracteres                                                             |
| `descripcion`                                  | Hasta 600 caracteres                                                             |
| `categoria`                                    | `anillos`, `pulseras`, `collares` o `aros`                                       |
| `precio`                                       | Entero (`int`) mayor a 0                                                         |
| `stock`                                        | Entero, 0 o más                                                                  |
| `descuento`                                    | `null` o `{ porcentaje: int 1–90, hasta: fecha o null }`                         |
| `modoDisponibilidad`                           | `automatico` o `consultar`                                                       |
| `estado`                                       | `publicado` o `borrador`                                                         |
| `fotos`                                        | Hasta 5; cada una con `publicId`, `url` (https o `/`), `ancho`, `alto` y `orden` |
| `coleccionId`, `ordenDestacado`, `publicadoEn` | Pueden ser `null`                                                                |

### `materiales`

`nombre` (único, sin distinguir mayúsculas ni tildes), `durabilidad`, `color`, `resistenciaAgua`, `idealPara`, `cuidados` y `waterproofPorDefecto`.

### `colecciones`

`nombre`, `slug` (único), `descripcion` (opcional) y `orden`.

### `configuracion`

Un solo documento con `_id: "tienda"`:

| Campo                   | Detalle                                                                                                                                                                      |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `whatsapp`              | Solo dígitos, 10 a 15, formato internacional (`5492612508683`); o vacío                                                                                                      |
| `instagram`             | Usuario sin `@`                                                                                                                                                              |
| `textos`                | `{ nombre: texto }`. La tienda usa `presentacion` (inicio), `nosotras`, `envios` y `cambios`; si alguno falta o está vacío, muestra uno por defecto (`src/tienda/textos.js`) |
| `umbralUltimasUnidades` | 0 a 10. Con 0 no existe "Últimas unidades"                                                                                                                                   |

Si el documento todavía no existe, la API usa valores por defecto (umbral 2).

### `admins`

Una sola cuenta: la especificación no prevé varias administradoras. Se crea con `npm run crear-admin`.

| Campo                       | Detalle                                                                                                               |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `usuario`                   | 3 a 30 caracteres: minúsculas, números, `.`, `-` y `_`. Único                                                         |
| `hashPassword`              | Hash de bcrypt (costo 12). El validador exige el formato de bcrypt, así la base rechaza una contraseña en texto plano |
| `versionSesion`             | Entero que sube al cambiar o recuperar la contraseña: invalida las sesiones abiertas                                  |
| `recuperacion`              | `null` o `{ tokenHash, vence }`: el pedido de recuperación pendiente. Se guarda el SHA-256 del token, nunca el token  |
| `creadoEn`, `actualizadoEn` | Fechas                                                                                                                |

### `intentosLogin`

Un documento por intento fallido de login (o de contraseña actual) y por pedido de mail de recuperación.

| Campo      | Detalle                                                    |
| ---------- | ---------------------------------------------------------- |
| `tipo`     | `login` o `recuperacion`                                   |
| `ip`       | IP de quien hizo el pedido (la que da Netlify)             |
| `usuario`  | Solo en los de `login`                                     |
| `creadoEn` | Fecha. Un índice TTL borra cada documento a los 15 minutos |

### Reglas que aplica el panel (etapa 4)

| Campo             | Regla                                                                                                                                          |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `slug`            | Sigue al nombre mientras el producto nunca se publicó; después queda fijo. En las colecciones, fijo desde que se crean                         |
| `estado`          | Para pasar a `publicado` hace falta al menos una foto; un publicado no puede quedarse sin fotos                                                |
| `fotos`           | `publicId` de Cloudinary (`nacar-atelier/productos/…`) o de muestra (`demo/…`). `url`, `ancho` y `alto` los da Cloudinary al verificar la foto |
| `publicadoEn`     | Se guarda en la **primera** publicación; volver de borrador no la cambia                                                                       |
| `ordenDestacado`  | Se asigna solo al marcar `destacado` (va al final) y se borra al desmarcarlo                                                                   |
| `descuento.hasta` | Se guarda como el fin del día elegido en Argentina (00:00 del día siguiente, UTC-3)                                                            |
| `materialId`      | Un material en uso no se puede eliminar                                                                                                        |
| `coleccionId`     | Al eliminar una colección, queda en `null`                                                                                                     |

## Índices

| Colección       | Nombre               | Clave                                      | Para qué                                |
| --------------- | -------------------- | ------------------------------------------ | --------------------------------------- |
| `productos`     | `slug_unico`         | `slug` (único)                             | La ficha por URL; evita duplicados      |
| `productos`     | `estado_categoria`   | `estado`, `categoria`                      | El catálogo filtrado                    |
| `productos`     | `destacados`         | `destacado`, `ordenDestacado`              | La sección de destacados                |
| `productos`     | `busqueda`           | texto en `nombre` (peso 3) y `descripcion` | La búsqueda                             |
| `materiales`    | `nombre_unico`       | `nombre` (único, collation `es`)           | Evita materiales repetidos              |
| `colecciones`   | `slug_unico`         | `slug` (único)                             | El filtro por colección                 |
| `admins`        | `usuario_unico`      | `usuario` (único)                          | El login                                |
| `admins`        | `token_recuperacion` | `recuperacion.tokenHash` (sparse)          | Encontrar el pedido de recuperación     |
| `intentosLogin` | `vencimiento`        | `creadoEn` (TTL, 15 minutos)               | Que los intentos viejos se borren solos |
| `intentosLogin` | `conteo`             | `tipo`, `ip`, `usuario`                    | Contar los intentos rápido              |

## Diferencias con la especificación

- **El índice de búsqueda usa idioma `none`, no `spanish`.** El algoritmo de raíces del español de MongoDB trata "collar" como un verbo: "collares" no encontraba "Collar de ágata", y "aro" no encontraba "aros". Sin ese algoritmo, la búsqueda igual ignora mayúsculas y tildes, y los singulares y plurales se agregan en `netlify/functions/_lib/busqueda.js`.
- **Se agregaron índices** que la especificación no listaba: `nombre_unico` en materiales, `slug_unico` en colecciones, `token_recuperacion` en admins y `conteo` en intentosLogin.
- **`admins` tiene `versionSesion` y `recuperacion`**, que la especificación no detallaba. Sirven para cerrar sesiones al cambiar la contraseña y para el link de recuperación.
- **`intentosLogin` también guarda los pedidos de mail de recuperación** (`tipo: 'recuperacion'`), para limitarlos.
- **La ficha se pide por `?slug=`:** `GET /api/producto?slug=...` en vez de `/api/producto/<slug>`, para no necesitar reglas de redirección extra.

## Datos de prueba

`npm run db:datos-prueba` (o `npm run db:local`, la primera vez) carga los datos de `scripts/datos-prueba.json` y completa lo que el JSON no trae:

| Qué              | Cómo                                                                                                                                                                                                                                      |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `slug`           | Generado del nombre                                                                                                                                                                                                                       |
| `stock`          | De cada 10 productos: 1 agotado (0), 2 con pocas unidades (2 y 1) y 7 con 5                                                                                                                                                               |
| `publicadoEn`    | Los primeros 4, hace 1 a 4 días (llevan "Nuevo"); el resto, hace más de 40 días                                                                                                                                                           |
| `waterproof`     | El del JSON; si no está, el `waterproofPorDefecto` del material                                                                                                                                                                           |
| `ordenDestacado` | Los 3 destacados, en el orden del JSON                                                                                                                                                                                                    |
| `fotos`          | La foto de muestra (`public/img/muestra-nacar.jpeg`, `publicId: "demo/muestra-nacar"`), la misma para todos. Con ella se pueden publicar, y al eliminarlos no se intenta borrar nada de Cloudinary. Las fotos reales llegan en la etapa 6 |
| Configuración    | WhatsApp `5492612508683` (el del catálogo, **a confirmar**) e Instagram `nacar_atelier_`                                                                                                                                                  |

Casos especiales, para probar cada situación de la tienda:

| Producto                                | Caso                                        |
| --------------------------------------- | ------------------------------------------- |
| Pulsera de acero dorado con pelotitas   | Oferta del 15 %, sin fecha de fin           |
| Cadena laminada en oro con dije de dona | Oferta del 20 % que vence en 10 días        |
| Aritos de acero dorado                  | Oferta del 10 % **vencida** (no se muestra) |
| Collar de piedras naturales             | Modo "Consultar disponibilidad"             |
| Pulsera doble de acero dorado           | **Borrador** (no aparece en la tienda)      |

El script es idempotente: busca por nombre (materiales y colecciones) o por slug (productos), y actualiza en vez de duplicar.
