# Deploy: cómo publicar la tienda

Guía paso a paso para poner la tienda en línea. Según la especificación, las cuentas, las claves y el deploy los maneja Sofía; este documento dice qué hacer y en qué orden.

**Resumen:**

1. MongoDB Atlas
2. Cloudinary
3. Resend
4. Netlify
5. Pasar a `main` y publicar
6. Revisión después de publicar
7. Dominio propio
8. Mantenimiento

---

## 1. MongoDB Atlas (la base de datos)

1. **Creá un cluster gratis (M0).**
   - **Región:** elegí **AWS / N. Virginia (us-east-1)** u **Ohio (us-east-2)**. Las funciones de Netlify corren en Estados Unidos (Ohio) en el plan gratis: con la base cerca, cada pedido tarda menos. Una base en São Paulo sumaría un viaje largo en cada consulta.
2. **Dos usuarios de la base** (_Database Access_), cada uno con lo justo para lo suyo. Los dos con **contraseña larga y aleatoria** (botón _Autogenerate_). **Ninguno** con _Atlas admin_.

   | Usuario       | Lo usa                                                            | Permisos (_Specific privileges_)                  |
   | ------------- | ----------------------------------------------------------------- | ------------------------------------------------- |
   | `nacar-app`   | La tienda, desde Netlify                                          | `readWrite` sobre `nacar-atelier`                 |
   | `nacar-setup` | Vos, desde tu compu, para preparar la base, respaldar y restaurar | `readWrite` **y** `dbAdmin` sobre `nacar-atelier` |

   `db:indices` necesita `dbAdmin`: crea los validadores de cada colección y, si ya existe, los actualiza con el comando `collMod`. Con solo `readWrite` falla con _user is not allowed to do action [collMod]_.

   La app no necesita ese permiso, y así, si se filtrara la URI de Netlify, nadie podría cambiar ni quitar los validadores. La contraseña de `nacar-setup` no se carga en ningún lado: solo en tu `.env` mientras la usás.

   Si querés una base de demo (`nacar-demo`, ver el paso 5), sumale a `nacar-setup` los mismos permisos sobre esa base.

3. **Acceso por red** (_Network Access_): agregá `0.0.0.0/0` (desde cualquier lugar).
   - Las funciones de Netlify no tienen una IP fija, así que no se puede restringir por IP.
   - La protección real es el usuario con contraseña larga y permisos mínimos.
4. **Cadena de conexión:** _Connect_ → _Drivers_ → copiá la URI y reemplazá `<db_username>` y `<db_password>`. Armá dos:
   - **con `nacar-app`:** es el `MONGODB_URI` de Netlify;
   - **con `nacar-setup`:** es la que ponés en tu `.env` para el paso 5.

   Si la contraseña tiene símbolos (`@`, `:`, `/`, `%`…), tienen que ir codificados en la URI. Lo más simple es generar una con solo letras y números.

5. **Preparar la base desde tu compu.** Con la URI de `nacar-setup` en el `.env` y `MONGODB_DB=nacar-atelier`:

   ```bash
   npm run db:indices       # colecciones, validadores e índices
   npm run crear-admin      # la cuenta de la dueña (elegí una contraseña de 10+ caracteres)
   ```

   **Datos de prueba:** no los cargues en la base de producción. Los productos reales los carga la dueña desde el panel. Si necesitás mostrar la tienda antes con productos de ejemplo, usá **otra base**: por ejemplo, `MONGODB_DB=nacar-demo` y `npm run db:datos-prueba -- --confirmar`.

6. **Volvé tu `.env` a la base local** (`mongodb://127.0.0.1:27018/`) para seguir desarrollando sin tocar producción.

## 2. Cloudinary (fotos)

Ya está creada y probada. Para producción no hay que cambiar nada: las mismas tres claves (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET`) se cargan en Netlify. Las fotos van a la carpeta `nacar-atelier/productos`.

## 3. Resend (mail de recuperación de contraseña)

- **Mientras no haya dominio propio:** el remitente tiene que ser `onboarding@resend.dev`, y **solo llega al mail con el que creaste la cuenta de Resend**. Para probar alcanza; para la dueña no.
- **Con el dominio:**
  1. En Resend → _Domains_, agregá el dominio (por ejemplo, `nacaratelier.com.ar`).
  2. Cargá en el DNS del dominio los registros que te indique (SPF y DKIM).
  3. Cuando figure como verificado, cambiá:
     - `MAIL_REMITENTE=Nacar Atelier <no-responder@nacaratelier.com.ar>`
     - `MAIL_RECUPERACION=` el mail de la marca.

## 4. Netlify

1. **_Add new project_ → _Import an existing project_ → GitHub → `nacar-atelier`.**
2. **Build:** Netlify lee `netlify.toml`, así que no hay que tocar nada. El comando es `npm run build`, la carpeta publicada es `dist` y las funciones están en `netlify/functions`, con Node 22.
3. **Variables de entorno** (_Project configuration → Environment variables_):

   | Variable                                                               | Valor                                                                                                                                      |
   | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
   | `MONGODB_URI`                                                          | La URI de Atlas (paso 1.4)                                                                                                                 |
   | `MONGODB_DB`                                                           | `nacar-atelier`                                                                                                                            |
   | `JWT_SECRET`                                                           | 64 caracteres al azar. **Otra distinta de la de tu `.env`**: `node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"` |
   | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Las de Cloudinary                                                                                                                          |
   | `RESEND_API_KEY`, `MAIL_REMITENTE`, `MAIL_RECUPERACION`                | Las de Resend (paso 3)                                                                                                                     |
   | `URL_SITIO`                                                            | La URL pública, sin barra al final: primero `https://<nombre>.netlify.app`, y cuando tengas dominio, `https://nacaratelier.com.ar`         |

   `URL_SITIO` es importante: el panel rechaza los pedidos que vienen de otro origen (protección CSRF), y el mail de recuperación y la vista previa al compartir arman sus links con ella.

   **Sumá también `SECRETS_SCAN_OMIT_KEYS` = `MONGODB_DB,URL_SITIO,MAIL_REMITENTE`.** Netlify revisa que el valor de ninguna variable aparezca en el código o en el build. Estas tres no son secretas y aparecen a propósito:
   - `nacar-atelier` es el nombre del proyecto y de la carpeta de fotos;
   - la URL va en la vista previa al compartir;
   - el remitente se ve en cada mail.

   Sin esta variable, el build falla con _Secret env var "MONGODB_DB"'s value detected_. Las claves de verdad (`MONGODB_URI`, `JWT_SECRET`, Cloudinary, Resend) siguen controladas. No uses `SECRETS_SCAN_ENABLED=false`, que apaga el control para todas.

4. **Ahorrar créditos** (especificación). En _Project configuration → Build & deploy → Branches and deploy contexts_:
   - **Production branch:** `main`.
   - **Branch deploys:** _None_. Un push a `develop` no publica nada.
   - **Deploy Previews:** desactivadas, salvo que quieras ver un pull request publicado antes de mergearlo.
5. **Sacar el cartel "Powered by Netlify":** _Project configuration → General → Powered by Netlify badge_.

## 5. Pasar a `main` y publicar

1. En GitHub, abrí un **pull request** de `develop` a `main`.
2. La CI (GitHub Actions) corre lint, tests y tests de punta a punta. Esperá el tilde verde.
3. Mergealo: Netlify publica `main` automáticamente.

Después, cada vez que quieras publicar cambios, repetís este paso. Juntá varios cambios por pull request: cada deploy a producción gasta créditos.

## 6. Revisión después de publicar

Cerrá el checklist de seguridad de la especificación (ver [seguridad.md](seguridad.md)):

- [ ] **[securityheaders.com](https://securityheaders.com)** con la URL de la tienda: tiene que dar **A** o mejor. Están `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Strict-Transport-Security` y `Permissions-Policy`.
- [ ] **El panel:** entrar a `/gestion`, cargar un producto con foto desde el celular, publicarlo y verlo en la tienda.
- [ ] **El mail de recuperación** llega (con Resend ya configurado).
- [ ] **La vista previa al compartir:** pegá la URL en un chat de WhatsApp contigo mismo y fijate que aparezca la imagen. Si no se actualiza, probá en [opengraph.xyz](https://www.opengraph.xyz).
- [ ] **Desde el celular:** la tienda se ve bien y el botón de WhatsApp abre el chat con el mensaje armado.
- [ ] **El panel no aparece en Google:** `/gestion` responde con `X-Robots-Tag: noindex`.

## 7. Dominio propio

1. **La dueña** compra el dominio en [nic.ar](https://nic.ar), por ejemplo `nacaratelier.com.ar`.
2. En Netlify → _Domain management_ → _Add a domain_. Netlify te indica qué servidores DNS (_nameservers_) cargar en NIC Argentina, en "Delegar".
3. Cuando el dominio funcione, Netlify activa HTTPS solo (Let's Encrypt), y la dirección `.netlify.app` pasa a redirigir al dominio principal.
4. Cambiá `URL_SITIO` en Netlify al dominio nuevo y **volvé a publicar** (_Deploys → Trigger deploy_), para que la vista previa al compartir use el dominio.
5. Configurá Resend con el dominio (paso 3).

## 8. Mantenimiento

| Qué                                                           | Cada cuánto                                     | Comando                                                                                                                           |
| ------------------------------------------------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Respaldo de la base (Atlas M0 no tiene respaldos automáticos) | Una vez por semana, o antes de un cambio grande | `npm run respaldar`, con el `.env` apuntando a Atlas (usuario `nacar-setup`). Guardá la carpeta `respaldos/…` en un Drive privado |
| Fotos huérfanas en Cloudinary                                 | Una vez por mes                                 | `npm run limpiar-fotos` (y `-- --borrar` si hay)                                                                                  |
| Consumo de Netlify y Cloudinary                               | Una vez por mes                                 | En el panel de cada servicio (_Usage_)                                                                                            |
| Dependencias con problemas de seguridad                       | Cada tanto                                      | `npm audit --omit=dev`                                                                                                            |

**Para restaurar un respaldo** (por ejemplo, en una base nueva):

```bash
npm run db:indices
npm run restaurar -- respaldos/2026-12-17_14-30 --confirmar
```

La base tiene que estar vacía: restaurar nunca pisa datos.
