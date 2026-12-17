# Nacar Atelier

Tienda web de **Nacar Atelier**, una marca de accesorios de Mendoza, Argentina (collares, pulseras, aros y anillos con piedras naturales, perlas, cristales y acero).

Es un **catálogo de consulta**: las clientas ven los productos, arman una lista y consultan por WhatsApp, donde se cierra la venta. No hay pago dentro de la página. La dueña maneja productos, fotos, stock y descuentos desde un panel privado.

> Estado: **código completo** (etapas 1 a 8), con tests de punta a punta y CI. Falta publicarla: Atlas, Netlify, el dominio y Resend, siguiendo [docs/deploy.md](docs/deploy.md).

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

No hace falta instalar nada en forma global: Netlify CLI y Playwright están como dependencias de desarrollo.

Playwright (tests de punta a punta) usa un Chromium propio. Se instala dentro del proyecto, en `node_modules`, con:

```bash
# Git Bash
PLAYWRIGHT_BROWSERS_PATH=0 npx playwright install chromium
# PowerShell
$env:PLAYWRIGHT_BROWSERS_PATH=0; npx playwright install chromium
```

## Cómo correrlo en local

La primera vez:

```bash
npm install            # instala las dependencias
cp .env.example .env   # crea tu archivo de variables
```

En el `.env`, para trabajar con la base local, completá:

```bash
MONGODB_URI=mongodb://127.0.0.1:27018/
MONGODB_DB=nacar-atelier
URL_SITIO=http://localhost:8888
JWT_SECRET=   # 64 caracteres al azar, ver .env.example
```

Sin `URL_SITIO`, el panel rechaza todos los pedidos (403) y la recuperación de contraseña no puede armar el link.

Después, cada vez que trabajes, abrí **dos terminales**:

```bash
# Terminal 1: la base de datos local (dejala abierta)
npm run db:local

# Terminal 2: el front y la API juntos
npm run dev
```

- **`npm run db:local`** levanta un MongoDB en tu compu, sin instalarlo ni tener cuenta de Atlas. La primera vez descarga MongoDB (unos 100 MB) y carga los datos de prueba. Los datos quedan en `.datos-locales/`; para empezar de cero, cerrala y borrá esa carpeta. Para detenerla, usá **Ctrl+C** (no cierres la terminal con la cruz, porque MongoDB puede quedar corriendo).
- **`npm run dev`**: abrí **http://localhost:8888**. Esa es la URL que hay que usar, porque junta el front con la API. Por ejemplo, http://localhost:8888/api/productos. El panel está en http://localhost:8888/gestion.

Los cambios en el código (front y funciones) se ven al instante, sin reiniciar.

Para ver la tienda con los productos de prueba y sus fotos de muestra, con `db:local` corriendo: `npm run db:datos-prueba`.

El panel está en **http://localhost:8888/gestion** (primero creá tu cuenta, ver abajo). Los cambios en el `.env`, no: hay que cortar `npm run dev` y volver a correrlo.

### Crear la cuenta de administradora

Una vez por base de datos (la local y la de Atlas son cuentas distintas):

```bash
npm run crear-admin
```

Pide usuario y contraseña (mínimo 10 caracteres; no se ve mientras la escribís). Si ya existe una cuenta, se niega. Para reemplazarla, por ejemplo si se perdió el acceso y tampoco funciona el mail: `npm run crear-admin -- --reemplazar`.

**Si `db:local` dice que el puerto 27018 está ocupado,** quedó corriendo una base de una sesión anterior. En PowerShell:

```powershell
Get-Process mongod-x64* | Stop-Process
```

### Con MongoDB Atlas

1. Poné en el `.env` la URI de Atlas y el nombre de la base.
2. Prepará las colecciones, validadores e índices: `npm run db:indices`.
3. Si es una base de prueba, cargale los datos de prueba: `npm run db:datos-prueba -- --confirmar`. Sin `--confirmar` se niega a correr, para no pisar productos reales.
4. Creá la cuenta: `npm run crear-admin`.

## Scripts

| Comando                   | Qué hace                                                                        |
| ------------------------- | ------------------------------------------------------------------------------- |
| `npm run dev`             | Front + API juntos con `netlify dev` (puerto 8888)                              |
| `npm run dev:front`       | Solo el front con Vite (puerto 5173), sin API                                   |
| `npm run build`           | Arma el sitio para producción en `dist/`                                        |
| `npm run preview`         | Sirve el `dist/` armado, para revisarlo                                         |
| `npm run lint`            | Revisa el código con ESLint                                                     |
| `npm run format`          | Formatea todo el código con Prettier                                            |
| `npm run format:check`    | Verifica el formato sin cambiar nada (lo usa la CI)                             |
| `npm run db:local`        | Base MongoDB local para desarrollo (puerto 27018)                               |
| `npm run db:indices`      | Crea o actualiza colecciones, validadores e índices                             |
| `npm run db:datos-prueba` | Carga los datos de prueba (pide `-- --confirmar` si la base no es local)        |
| `npm run crear-admin`     | Crea la cuenta de administradora (pide los datos por consola)                   |
| `npm run limpiar-fotos`   | Lista las fotos de Cloudinary que ningún producto usa (`-- --borrar` las borra) |
| `npm test`                | Corre los tests unitarios y de integración una vez                              |
| `npm run test:watch`      | Corre los tests y los repite al guardar                                         |
| `npm run test:e2e`        | Tests de punta a punta con Playwright (levanta su propio servidor y base)       |
| `npm run respaldar`       | Exporta la base a `respaldos/<fecha>/` (EJSON)                                  |
| `npm run restaurar`       | Importa un respaldo en una base vacía (`-- respaldos/<fecha> --confirmar`)      |

## Tests de punta a punta

```bash
npm run test:e2e
```

Abre la tienda en un Chromium con tamaño de celular (Pixel 7) y prueba lo que haría una persona: armar la lista y consultar por WhatsApp, consultar desde la ficha, ver que una pieza agotada no se pueda sumar, entrar al panel, crear un producto y cambiar el stock.

No usa tu base ni tus claves: `scripts/servidor-e2e.js` levanta su propia base en memoria, carga los datos de prueba, crea un usuario de test y arranca `netlify dev` en el puerto 8899. La primera corrida tarda más (unos 2 minutos), porque arma todo desde cero. En tu compu el resultado sale en la terminal. En la CI, si falla, el reporte HTML queda como archivo descargable de la corrida (_Artifacts_ → `informe-playwright`, se guarda 7 días).

## Integración continua

`.github/workflows/ci.yml` corre en GitHub Actions en cada push a `develop` y en cada pull request a `main`:

1. **calidad:** lint, formato, tests unitarios y de integración, y build.
2. **e2e:** los tests de punta a punta. Solo corre si pasó la primera.

El resultado se ve en la pestaña **Actions** del repo, y en el pull request como un tilde verde o una cruz roja. No usa ningún secreto.

## Estructura

```text
src/
  tienda/            páginas y componentes públicos
  gestion/           panel (carga diferida con React.lazy)
  compartido/        componentes y utilidades comunes
  estilos/           variables de color y tipografía, estilos base
netlify/functions/   la API (una función por endpoint)
  _lib/              código compartido entre funciones
scripts/             scripts de consola (crear admin, índices, datos de prueba, respaldos)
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
- [docs/deploy.md](docs/deploy.md): cómo publicarla (Atlas, Netlify, dominio, Resend) y el mantenimiento.
- [docs/manual-panel.md](docs/manual-panel.md): manual del panel para la dueña.
