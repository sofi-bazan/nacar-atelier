# Modelo de datos

> Se actualiza en cada etapa. Última: **etapa 1**. El modelo se implementa en la etapa 2: validadores `$jsonSchema`, índices y datos de prueba.

El diseño completo (colecciones, campos, índices y qué se embebe o se referencia) está en la sección "Modelo de datos en MongoDB" de [especificacion.md](especificacion.md). Este documento va a describir lo que efectivamente quedó implementado y cualquier diferencia con la especificación.

## Colecciones previstas

| Colección       | Qué guarda                                                         |
| --------------- | ------------------------------------------------------------------ |
| `productos`     | Cada pieza, con sus fotos embebidas                                |
| `materiales`    | Materiales con su ficha de cuidados                                |
| `colecciones`   | Agrupadores visuales (Colección Dorado, Naturaleza, etc.)          |
| `configuracion` | Un solo documento: WhatsApp, textos y umbral de "Últimas unidades" |
| `admins`        | La usuaria administradora                                          |
| `intentosLogin` | Intentos fallidos de login (se borran solos a los 15 minutos)      |

## Datos de prueba

Están en `scripts/datos-prueba.json`: 30 productos, 8 materiales y 7 colecciones, tomados del catálogo en PDF. Hasta que haya fotos reales, se usa como foto de muestra `scripts/fotos-demo/nacar.jpeg`.
