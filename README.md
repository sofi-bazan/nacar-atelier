# Nacar Atelier

Tienda web de **Nacar Atelier**, una marca de accesorios de Mendoza (collares, pulseras, aros y anillos con piedras naturales, perlas, cristales y acero).

Es un **catálogo de consulta**: las clientas ven los productos, arman una lista y consultan por WhatsApp, donde se cierra la venta. No hay pago dentro de la página. La dueña maneja productos, fotos, stock y descuentos desde un panel privado.

> Estado: **etapa 1, base del proyecto.** La tienda y el panel todavía son páginas provisorias.

## Stack

| Parte         | Herramienta                                                                 |
| ------------- | --------------------------------------------------------------------------- |
| Front         | React + Vite (JavaScript), React Router, CSS propio con variables           |
| API           | Netlify Functions (Node.js) en `netlify/functions/`, accesibles en `/api/*` |
| Base de datos | MongoDB Atlas                                                               |
| Fotos         | Cloudinary                                                                  |
| Mails         | Resend (recuperación de contraseña)                                         |
| Tests         | Vitest, React Testing Library, mongodb-memory-server, Playwright            |
| Calidad       | ESLint + Prettier, GitHub Actions                                           |

La especificación completa está en [docs/especificacion.md](docs/especificacion.md).

## Requisitos

- Node.js 22 o más nuevo (`node -v`).
- npm (viene con Node).

No hace falta instalar nada en forma global: Netlify CLI está como dependencia de desarrollo.

## Cómo correrlo en local

```bash
npm install            # instala las dependencias (solo la primera vez)
cp .env.example .env   # crea tu archivo de variables y completalo
npm run dev            # levanta el front y la API juntos
```

Abrí **http://localhost:8888**. Esa es la URL que hay que usar, porque junta el front con las funciones. El panel está en http://localhost:8888/gestion.

Los cambios en el código se ven al instante, sin recargar.

## Scripts

| Comando                | Qué hace                                            |
| ---------------------- | --------------------------------------------------- |
| `npm run dev`          | Front + API juntos con `netlify dev` (puerto 8888)  |
| `npm run dev:front`    | Solo el front con Vite (puerto 5173), sin API       |
| `npm run build`        | Arma el sitio para producción en `dist/`            |
| `npm run preview`      | Sirve el `dist/` armado, para revisarlo             |
| `npm run lint`         | Revisa el código con ESLint                         |
| `npm run format`       | Formatea todo el código con Prettier                |
| `npm run format:check` | Verifica el formato sin cambiar nada (lo usa la CI) |
| `npm test`             | Corre los tests unitarios y de integración una vez  |
| `npm run test:watch`   | Corre los tests y los repite al guardar             |

## Estructura

```text
src/
  tienda/            páginas y componentes públicos
  gestion/           panel (carga diferida con React.lazy)
  compartido/        componentes y utilidades comunes
  estilos/           variables de color y tipografía, estilos base
netlify/functions/   la API (una función por endpoint)
  _lib/              código compartido entre funciones
scripts/             scripts de consola (crear admin, índices, datos de prueba)
  fotos-demo/        fotos provisorias para los datos de prueba
tests/               unit/, integracion/, e2e/
docs/                documentación técnica
public/              archivos estáticos (robots.txt, icono, imágenes)
```

## Variables de entorno

Están todas listadas y explicadas en [.env.example](.env.example). En producción se cargan en Netlify: _Project configuration → Environment variables_.

**El archivo `.env` nunca se sube a git.**

## Documentación

- [docs/arquitectura.md](docs/arquitectura.md): cómo se conectan las partes.
- [docs/api.md](docs/api.md): endpoints de la API.
- [docs/modelo-de-datos.md](docs/modelo-de-datos.md): colecciones de MongoDB.
- [docs/seguridad.md](docs/seguridad.md): medidas de seguridad. En el código, cada una está marcada con `// SEGURIDAD:`.
