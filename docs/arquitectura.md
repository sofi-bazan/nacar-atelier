# Arquitectura

> Se actualiza en cada etapa. Última: **etapa 1 (base del proyecto)**.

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

| Carpeta                   | Contenido                                                                                         |
| ------------------------- | ------------------------------------------------------------------------------------------------- |
| `src/tienda/`             | Páginas y componentes que ven las clientas                                                        |
| `src/gestion/`            | Panel de administración (carga diferida)                                                          |
| `src/compartido/`         | Componentes comunes (iconos, separador)                                                           |
| `src/estilos/`            | `variables.css` (colores, fuentes y espacios de la marca) y `base.css`                            |
| `netlify/functions/`      | La API                                                                                            |
| `netlify/functions/_lib/` | Código compartido de la API (Netlify no publica las carpetas que empiezan con `_` como endpoints) |
| `scripts/`                | Scripts de consola: crear admin, índices y datos de prueba                                        |
| `tests/`                  | `unit/`, `integracion/` y `e2e/`                                                                  |

## Rutas del front

| Ruta         | Página               | Estado               |
| ------------ | -------------------- | -------------------- |
| `/`          | Inicio               | Provisoria (etapa 1) |
| `/gestion/*` | Panel                | Provisoria (etapa 1) |
| `*`          | Página no encontrada | Lista                |

## Diseño

- Los colores, las fuentes y los espacios están en `src/estilos/variables.css` y salen de la sección "Identidad de marca" de la especificación.
- **Accesibilidad de los colores:**
  - El dorado (`#A9875C`) y el taupe (`#8C7259`) no tienen contraste suficiente para texto chico sobre el fondo crema. El dorado se usa solo en líneas e iconos, y el taupe en el logo y en textos grandes.
  - Para los textos secundarios se agregó `--color-texto-suave` (`#6E5642`, contraste 5,9:1).
- **Fuentes:** Cormorant Garamond (títulos), Montserrat (textos) y Great Vibes (acentos manuscritos). Se sirven desde el propio sitio con los paquetes `@fontsource`, solo con el alfabeto latino.
- **Mobile first:** los estilos se escriben para 375 px y se agregan `@media (min-width: …)` para pantallas grandes.

## Desarrollo local

`npm run dev` corre `netlify dev`, que:

1. levanta Vite en el puerto 5173;
2. levanta las funciones;
3. publica todo junto en el **8888**, con las mismas redirecciones y encabezados que en producción (salvo la CSP, ver [seguridad.md](seguridad.md)).
