# API

> Se actualiza en cada etapa. Última: **etapa 1**. Todavía no hay endpoints: llegan en la etapa 2 (públicos) y en las etapas 3 y 4 (administración).

## Convenciones

- Todos los endpoints están bajo `/api/`. Por ejemplo, `/api/productos` corre `netlify/functions/productos.js`.
- Las respuestas son siempre JSON:
  - si todo sale bien, los datos;
  - si hay un error, `{ "error": "mensaje" }`.
- Al navegador nunca llega el detalle técnico de un error: ese detalle va al log de Netlify.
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

## Endpoints

_(Se completan a partir de la etapa 2.)_
