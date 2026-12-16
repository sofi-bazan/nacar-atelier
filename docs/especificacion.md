# Nacar Atelier: especificación del proyecto

Última actualización: 16/12/2026. Documento de referencia para el desarrollo con Claude Code.

## Stack y costos

La tienda se puede lanzar **gratis** con React + Netlify + MongoDB Atlas + Cloudinary. El único gasto recomendado es el **dominio propio** (un pago anual), que es lo que saca el `.netlify.app` sin pagar ningún plan.

| Parte | Herramienta | Plan | Por qué |
| --- | --- | --- | --- |
| Frontend | React + Vite (JavaScript, HTML, CSS) | Gratis | Es lo que ya usás en tu portfolio |
| Hosting del front | Netlify | Free | Permite dominio propio con SSL en el plan gratis ([precios](https://www.netlify.com/pricing/)). El cartel "Powered by Netlify" que aparece en los proyectos nuevos del plan gratis se apaga sin pagar, en Project configuration → General → Powered by Netlify badge (\[documentación\](https://docs.netlify.com/manage/projects/powered-by-netlify-badge/)) |
| Backend (API) | Netlify Functions en Node.js | Incluido en Netlify | El back queda en el mismo proyecto y el mismo deploy. No hace falta Flask ni otro servidor |
| Base de datos | MongoDB Atlas | M0 gratuito | Ya la usaste. Solo guarda texto (productos, colecciones, materiales y admin), así que el límite alcanza de sobra |
| Imágenes | Cloudinary | Free (25 créditos por mes) | Las fotos no van a la base: se suben a Cloudinary y en MongoDB se guarda solo la URL |
| Dominio | NIC Argentina (`.com.ar` o `.ar`) | Pago anual | Hace que la tienda se vea profesional. Consultá el arancel vigente en [nic.ar](https://nic.ar) |

**Por qué Netlify y no Vercel:** el plan gratis de Vercel (Hobby) es solo para uso personal y no comercial, y [sus términos](https://vercel.com/docs/limits/fair-use-guidelines) piden el plan pago para cualquier sitio comercial. Una tienda lo es, así que con Vercel habría que pagar desde el día uno. Netlify, en cambio, ya lo conocés y su plan gratis acepta dominio propio.

**Cuánto rinde Cloudinary gratis:** 1 crédito equivale a 1 GB de almacenamiento, 1 GB de tráfico o 1.000 transformaciones ([documentación](https://cloudinary.com/documentation/billing_and_plans)). Si cada foto se sube comprimida (unos 200 KB), 25 créditos son miles de fotos y mucho tráfico para una tienda chica. Para cuidarlo, el panel comprime y recorta las fotos antes de subirlas.

**Detalle a vigilar en Netlify:** el plan gratis actual funciona con 300 créditos por mes, y cada deploy a producción consume créditos. Como los productos se cargan desde el panel y no requieren deploy, solo se gasta cuando cambiás el código. Conviene juntar los cambios y no hacer deploy por cada commit (las ramas de prueba usan *deploy previews*).

**Si más adelante crecen**, el camino es pasar a un plan pago de Cloudinary o de Netlify. El código no cambia.

### Cómo funciona

1. La clienta entra a la tienda (React, en Netlify) y ve el catálogo, que se pide a la API (`/api/productos`).
2. La API (Netlify Functions) lee los productos de MongoDB Atlas y devuelve las URLs de las fotos de Cloudinary.
3. La clienta arma su lista de consulta y toca "Consultar por WhatsApp": se abre el chat con el mensaje armado. Esto pasa todo en el navegador, sin guardar nada.
4. La dueña entra al panel por una ruta que no aparece en ningún botón (por ejemplo `/gestion`) y se loguea.
5. Desde el panel carga productos y ajusta el stock. La foto se sube directo a Cloudinary con una firma que genera la API, y la API guarda el producto en MongoDB.

**Importante sobre la ruta escondida:** que no tenga botón está bien para la estética, pero **no es seguridad**. La protección real es el login: contraseña con hash (bcrypt), sesión en una cookie `httpOnly`, límite de intentos y cada endpoint de administración verificando la sesión en el servidor. Esto va en la sección de seguridad de la documentación.

## Alcance de la primera versión

La versión 1 es un **catálogo de consulta**: las clientas ven los productos y consultan por WhatsApp, donde se cierra la venta y se acuerda el pago (efectivo, transferencia o Mercado Pago). No hay cobro dentro de la página. Tu amiga maneja productos y stock sola desde un panel privado.

### Tienda (lo que ve la clienta)

- Inicio con la presentación de la marca, colecciones destacadas y novedades.
- Catálogo con filtro por categoría (anillos, pulseras, collares, aros), por material y por colección, búsqueda y orden por precio.
- Ficha de producto con varias fotos, frase, descripción, material, precio, disponibilidad y botón **"Consultar por WhatsApp"**, que abre el chat con el mensaje armado ("Hola! Quiero consultar por el Collar de acero dorado con dije de mariquita ($20.000)").
- **Lista de consulta:** la clienta puede juntar varias piezas y consultar por todas en un solo mensaje. Es como un carrito, pero no descuenta stock ni guarda pedidos.
- Sección de destacados en el inicio. Disponibilidad visible sin mostrar el número exacto (o el botón "Consultar disponibilidad" si ella lo elige): "Disponible", "Últimas unidades" (2 o menos) o "Agotado". Los agotados se ven en gris y no se pueden sumar a la lista.
- Página **"Cuidá tu joya"** con los cuidados y la ficha de cada material.
- Secciones "Nosotras", cómo comprar (consulta, medios de pago, envíos a todo el país) y contacto con WhatsApp e Instagram.
- Diseño *responsive*: la mayoría va a entrar desde el celular, por Instagram.

### Panel de administración (solo la dueña)

- Acceso por una ruta sin botón, con usuario y contraseña, cambio de contraseña y recuperación por mail.
- Alta y edición de productos: nombre, frase, descripción, precio, categoría, material, colección, stock, fotos (hasta 5, con orden), waterproof y destacado.
- **Estados:** publicado, borrador (oculto, conserva las fotos y se reactiva sin volver a cargarlo) y eliminar (borra también las fotos de Cloudinary).
- **Stock manual:** botones − y + en la lista y modo de disponibilidad por producto (automático o "Consultar disponibilidad").
- **Descuentos** por producto o por varios a la vez, con porcentaje y fecha de fin opcional.
- **Destacados:** elegir qué productos aparecen en el inicio y en qué orden.
- Aviso de productos con stock bajo o agotados.
- Gestión de colecciones, materiales (con su ficha de cuidados) y datos de la tienda (WhatsApp y textos).
- El detalle de cada función está en la sección "Productos: estados, stock, disponibilidad y descuentos".

### Fuera de alcance de la versión 1

- Pago dentro de la página (checkout de Mercado Pago), carrito con compra y registro de pedidos.
- Descuento automático de stock: lo ajusta la dueña a mano.
- Cálculo automático de envíos.
- Cuentas de clientas, favoritos y cupones.
- Varios usuarios administradores.

### Qué suma para tu portfolio

- **Testing:** tests de la API con Vitest y Supertest, de componentes con React Testing Library y de punta a punta con Playwright, que ya conocés.
- **CI:** el workflow de GitHub Actions de la guía de QA, adaptado a Node.
- **Seguridad:** autenticación, validación de datos, límite de intentos y variables de entorno.
- **Documentación completa:** la guía de más abajo.

No hace falta Python ni Flask: todo es JavaScript, en el front y en el back.

## Identidad de marca: Nacar Atelier

Nacar Atelier es una marca de Mendoza que hace accesorios con piedras naturales, perlas, cristales y acero, con envíos a todo el país. En la página, el nombre va **sin acento**. Su estética es cálida, minimalista y elegante: tonos arena y marrón, mucho aire y una tipografía serif fina. Esta guía sale de su [Instagram](https://www.instagram.com/nacar_atelier_/) y de su catálogo en PDF; los colores son aproximados y quedan así por ahora.

### Colores

| Uso | Color | Código aproximado |
| --- | --- | --- |
| Fondo principal | Crema o arena claro | `#F4EDE4` |
| Fondo secundario | Beige | `#E8DCCD` |
| Texto principal y títulos | Marrón oscuro | `#3B2A20` |
| Acento (iconos, líneas, botones) | Dorado tostado | `#A9875C` |
| Logo y bloques destacados | Taupe o marrón arena | `#8C7259` |
| Fondo de las fotos de producto | Blanco cálido | `#FBF8F4` |

Nada de negro puro ni de colores saturados: las fotos de las piezas (piedras de colores, dorado, plateado) tienen que ser lo que resalte.

### Tipografía

- **Títulos:** serif elegante en mayúsculas y con letras espaciadas, como "CATÁLOGO" o "COLECCIÓN · DORADO". Una opción gratuita muy parecida es [Cormorant Garamond](https://fonts.google.com/specimen/Cormorant+Garamond).
- **Etiquetas y textos:** sans serif liviana, con las etiquetas de categoría en mayúsculas espaciadas ("COLLAR", "PULSERA"), como en el catálogo. Opciones: [Montserrat](https://fonts.google.com/specimen/Montserrat) o Lato.
- **Acentos manuscritos:** el catálogo usa una letra cursiva para frases sueltas como "¿Tenés alguna consulta?" o "¡Gracias!". Se puede usar en uno o dos detalles por página, nunca en textos largos. Una opción gratuita es [Great Vibes](https://fonts.google.com/specimen/Great+Vibes).

### Elementos gráficos

- La **concha de nácar** es el símbolo de la marca (está en el logo y en el emoji 🐚 que usan siempre).
- Iconos de línea fina en dorado (escudo, gota, estrella de cuatro puntas, corazón), como en las placas de materiales.
- Separadores con una línea fina y una estrella de cuatro puntas en el medio.
- Fotos sobre texturas naturales: piedra, arena, conchas, tela, papel. Mucho espacio vacío alrededor.

### Tono de los textos

- Hablan en **primera persona del plural** y en femenino: "Para nosotras es importante…", "Si algo nos caracteriza es la calidad y el amor a las piedras naturales".
- **Frases cortas y evocadoras** como bajada del producto, y después el **detalle concreto** del material: "Para todos los días. Cristales de roca beige con perlas de río".
- En el catálogo, cada pieza tiene una **descripción directa** del material y el dije: "Cadena laminada en oro con dije cubic de girasol", "Pulsera de acero dorado con dijes de flores".
- **Nombres propios en mayúsculas** para algunas piezas: "Gargantilla PETRA CRISTAL".
- Firma con 🤍🐚. En la web se reemplaza por el icono de la concha.
- Trato cercano con voseo: "Tenés", "Escribinos", "Evitá", "Guardala".

### Qué cambia en la tienda por esto

- **Ficha de producto con estructura de marca:** categoría en mayúsculas, nombre o descripción de la pieza, frase opcional, precio y la ficha de su material (durabilidad, color, resistencia al agua e ideal para).
- **Colecciones** como agrupador visual en el inicio y en el catálogo (ver la lista de abajo).
- **Página "Cuidá tu joya"** con los cuidados del catálogo y las fichas de materiales del posteo fijado.
- **Filtros** por categoría (anillos, pulseras, collares, aros), material y colección, y etiqueta "Waterproof" en los productos que lo son.
- **Modelo de datos:** cada producto tiene `categoria`, `material`, `coleccion`, `frase`, `descripcion`, `precio`, `stock`, `waterproof`, `destacado`, `archivado` y `fotos`.

### Textos para usar en la página

Sacados del Instagram y del catálogo, para usar tal cual o como base.

**Frases de la marca (inicio, banners, bajadas de producto):**

- "Diseño delicado y atemporal" (lema de la bio)
- "La belleza está en lo simple"
- "Lo simple a veces es MÁS"
- "Para todos los días"
- "Elegancia que se siente"
- "Energía propia"
- "Piedras naturales y cristales, luz propia"
- "Nos dan elegancia a nuestros brazos" (para pulseras)
- "Si algo nos caracteriza es la calidad y el amor a las piedras naturales" (para "Nosotras")
- "Para nosotras es importante que conozcan los materiales con los que trabajamos" (para "Cuidá tu joya")
- "Que esta joya te acompañe en momentos lindos y te recuerde lo increíble que sos" (cierre del catálogo; ideal para el pie de la ficha o la página de cuidados)

**Colecciones que ya usan en el catálogo:** Colección Dorado, Dúo Dorado, Esencia Dorada, Naturaleza, Brillo Sutil, Piezas Esenciales y Complementos.

**Cuidá tu joya** (del catálogo):

1. Evitá el agua: no te duches ni nades con ella.
2. Evitá el contacto con perfumes, cremas o alcohol.
3. Guardala en un lugar seco.
4. Limpiala suavemente con un paño seco para mantener su brillo.

Las piezas waterproof (acero blanco, acero dorado waterproof) pueden llevar una nota aparte, porque sí resisten el agua.

**Materiales que aparecen en el catálogo:** acero dorado, acero blanco, acero inoxidable, laminado en oro (18K), laminado en plata, plata 925, piedras naturales (ágata y otras), cristales, perlas y cubic.

**Contacto:** "¿Tenés alguna consulta? Escribinos por WhatsApp o IG". WhatsApp 261 250-8683 (el del catálogo: confirmalo con ella) e Instagram @nacar\_atelier\_.

**Precios de referencia:** en el catálogo van de $6.000 a $45.000. Sirven para cargar los productos de prueba; los precios reales los carga ella desde el panel.

## Productos: estados, stock, disponibilidad y descuentos

El catálogo tiene unos 60 a 70 productos (la cantidad del catálogo en PDF) y rota según lo que trae la dueña. Por eso cada producto tiene un **estado** que se cambia desde el panel, en vez de crear y borrar productos todo el tiempo.

### Estados de un producto

| Estado | ¿Se ve en la tienda? | Fotos en Cloudinary | Para qué sirve |
| --- | --- | --- | --- |
| Publicado | Sí | Se mantienen | El producto está a la venta |
| Borrador | No | Se mantienen | Se agotó o no se vende por ahora, pero puede volver. Para reactivarlo se pasa a Publicado, sin volver a cargar nada |
| Eliminado | No | **Se borran** | No va a volver. Se borran las fotos de Cloudinary y el producto de la base, para liberar espacio |

- Un producto nuevo se puede guardar primero como borrador y publicar cuando esté listo.
- **Eliminar pide confirmación** ("Esto borra el producto y sus fotos y no se puede deshacer") y sugiere pasarlo a borrador como alternativa.
- La API borra las fotos de Cloudinary **antes** de borrar el producto de la base. Si Cloudinary falla, el producto no se borra y el panel muestra el error, para que no queden fotos huérfanas ocupando espacio.
- Al reemplazar o quitar una foto de un producto, la foto vieja también se borra de Cloudinary.

### Stock y disponibilidad

- El stock es un número que la dueña ajusta a mano con los botones **−** y **+**. La página nunca lo descuenta sola (las ventas se cierran por WhatsApp).
- Cada producto tiene un **modo de disponibilidad** que elige ella:
  - **Automático** (por defecto): la tienda muestra "Disponible", "Últimas unidades" (2 o menos) o "Agotado" según el stock.
  - **Consultar disponibilidad:** la tienda no muestra el estado y el botón dice "Consultar disponibilidad". Sirve cuando el stock no está al día o la pieza se hace a pedido.
- Un producto agotado sigue visible (en gris, con "Agotado") salvo que ella lo pase a borrador. Así las clientas pueden consultar si vuelve.
- El panel muestra arriba los productos con stock bajo o agotados.

### Descuentos

Los maneja la dueña desde el panel, por producto:

- Un **porcentaje de descuento** (por ejemplo, 15 %) y, opcionalmente, una **fecha de fin**. Pasada la fecha, el descuento deja de aplicarse solo.
- La tienda muestra el precio original tachado, el precio final y una etiqueta "-15 %".
- Se puede aplicar el mismo descuento a varios productos a la vez (por ejemplo, a toda una colección), seleccionándolos en la lista.
- El precio final se calcula en el servidor y se redondea a la centena (por ejemplo, $12.750 pasa a $12.800).

### Destacados y etiquetas

- **Destacados:** la dueña marca los productos que quiere mostrar en la sección "Destacados" del inicio y elige su orden.
- **Etiquetas** que se muestran sobre la foto:
  - *Nuevo:* se pone sola durante los primeros 30 días desde que se publicó el producto.
  - *Oferta:* se pone sola cuando tiene un descuento vigente.
  - *Waterproof:* la marca ella, para las piezas que resisten el agua.
  - *Últimas unidades* o *Agotado:* salen del stock, en modo automático.

### Lista de consulta

- La clienta suma productos con su cantidad y ve un **total estimado** (con los descuentos aplicados), para tener una idea de cuánto gastaría.
- El botón "Consultar por WhatsApp" arma un mensaje con este formato:

```text
¡Hola, Nacar Atelier! Quiero consultar por:
• Collar de acero dorado con dije de mariquita x1 — $20.000
• Pulsera de acero blanco x2 — $24.000
Total estimado: $44.000
```

- La lista se guarda en el navegador (`localStorage`), así no se pierde si la clienta cierra Instagram y vuelve. No se guarda nada en la base.
- La página aclara que el total es estimado y que precio, disponibilidad y envío se confirman por WhatsApp.

### Cambios y devoluciones

Hay cambios, pero no devoluciones. Esto va en la sección "Cómo comprar" y en las preguntas frecuentes. Las condiciones exactas del cambio (plazo, estado de la pieza) quedan por confirmar con la dueña.

## Fotos y Cloudinary

El plan gratis de Cloudinary (25 créditos por mes) alcanza con mucho margen para este catálogo, siempre que las fotos se compriman al subirlas y se sirvan en el tamaño justo. Si el sitio crece mucho, el paso siguiente es un plan pago de Cloudinary, sin cambiar código.

### Estimación de consumo por mes

1 crédito equivale a 1 GB de almacenamiento, 1 GB de tráfico o 1.000 transformaciones.

| Recurso | Estimación | Créditos |
| --- | --- | --- |
| Almacenamiento | 70 productos × 4 fotos × unos 500 KB, más las versiones generadas | menos de 0,5 |
| Transformaciones | 3 tamaños × 2 formatos por foto; se generan una sola vez y quedan en caché | unos 2 |
| Tráfico | unos 2 MB de fotos por visita (miniaturas del catálogo y algunas fichas) | 1 cada 500 visitas |

Con unos 22 créditos libres para tráfico, el plan gratis soporta alrededor de **10.000 visitas por mes**. Para una marca con menos de 100 seguidores hoy, es muchísimo margen. El panel de Cloudinary muestra el consumo real para controlarlo.

### Compresión sin perder calidad

Las fotos del iPhone pesan entre 3 y 8 MB y miden unos 4000 píxeles. Se procesan en dos pasos:

1. **Al subir (en el navegador del panel):** la foto se achica a 2000 píxeles del lado más largo y se convierte a JPEG con calidad 85 %. Queda en unos 300 a 600 KB, sin diferencia visible en pantalla. Así la subida es rápida desde el celular y se ocupa poco espacio.
2. **Al mostrar (en la tienda):** Cloudinary entrega cada foto con `f_auto` (elige WebP o AVIF según el navegador) y `q_auto` (ajusta la calidad sin que se note), en el ancho que necesita cada pantalla: unos 400 px para las miniaturas del catálogo y 800 a 1200 px para la ficha, con `srcset` para pantallas de alta densidad.

**Fotos HEIC:** el iPhone puede guardar en formato HEIC. Desde Safari en el iPhone, al subir se convierten a JPEG solas. Si llega un HEIC desde otra compu y el navegador no lo puede leer, se sube el original y Cloudinary lo convierte al mostrarlo.

**Otros cuidados:** se borran los datos de ubicación (EXIF) al procesar la foto; las miniaturas cargan en diferido (`loading="lazy"`) y se reserva su lugar para que la página no salte mientras cargan.

### Cómo se suben y se borran

- La foto va **directo del navegador a Cloudinary**, sin pasar por las funciones de Netlify (que tienen límite de tamaño y de tiempo).
- Para subir, el panel pide primero una **firma** a la API, que solo la da con la sesión iniciada. Sin firma, Cloudinary rechaza la subida: nadie de afuera puede subir fotos a la cuenta.
- En la base se guarda el `public_id` de cada foto (su identificador en Cloudinary), además de la URL. Con ese `public_id` la API la borra cuando se elimina el producto o se reemplaza la foto.
- Todas las fotos van a una carpeta `nacar-atelier/productos` dentro de la cuenta.
- El borrado se hace desde la API, porque necesita la clave secreta de Cloudinary, que nunca llega al navegador.

## Modelo de datos en MongoDB

Sí, en una base no relacional también se hace modelo de datos: se llama **modelo de documentos**. En vez de normalizar en muchas tablas, se decide qué datos van **embebidos** dentro de un documento y cuáles van en otra colección con una **referencia**. La regla práctica: se embebe lo que pertenece solo a ese documento y se lee siempre junto (las fotos de un producto); se referencia lo que comparten muchos documentos y se edita en un solo lugar (un material y su ficha de cuidados).

Además, aunque MongoDB no obliga a tener un esquema, este proyecto lo define en dos lugares: con **validación en la API** (Zod) y con un **validador `$jsonSchema`** en cada colección de Atlas, para que la base rechace datos mal formados aunque alguien se saltee la API.

### Colecciones

| Colección | Qué guarda | Relación |
| --- | --- | --- |
| `productos` | Cada pieza, con sus fotos embebidas | Referencia a `materiales` y a `colecciones` |
| `materiales` | Acero dorado, acero blanco, laminado en oro, etc., con su ficha de cuidados | Muchos productos usan un material |
| `colecciones` | Colección Dorado, Naturaleza, Brillo Sutil, etc. | Muchos productos pueden estar en una colección (opcional) |
| `configuracion` | Un solo documento: número de WhatsApp, textos de la tienda, umbral de últimas unidades | Independiente |
| `admins` | La usuaria administradora: usuario, hash de la contraseña | Independiente |
| `intentosLogin` | Intentos fallidos de login por IP y usuario | Se borran solos a los 15 minutos (índice TTL) |

Las **categorías** (anillos, pulseras, collares, aros) no son una colección: son un valor fijo dentro del producto (un *enum*). Si algún día hace falta una quinta, se agrega en el código y en el validador.

### Documento de `productos`

| Campo | Tipo | Obligatorio | Detalle |
| --- | --- | --- | --- |
| `_id` | ObjectId | Sí | Lo genera MongoDB |
| `slug` | String | Sí | Para la URL: `/producto/collar-acero-dorado-mariquita`. Único |
| `nombre` | String | Sí | Entre 3 y 80 caracteres |
| `frase` | String | No | Bajada corta: "Para todos los días" |
| `descripcion` | String | No | Hasta 600 caracteres, texto plano |
| `categoria` | String (enum) | Sí | `anillos`, `pulseras`, `collares` o `aros` |
| `materialId` | ObjectId | Sí | Referencia a `materiales` |
| `coleccionId` | ObjectId | No | Referencia a `colecciones` |
| `precio` | Int | Sí | En pesos, sin decimales. Mayor a 0 |
| `descuento` | Objeto | No | `{ porcentaje: Int 1–90, hasta: Date o null }` |
| `stock` | Int | Sí | 0 o más |
| `modoDisponibilidad` | String (enum) | Sí | `automatico` o `consultar` |
| `estado` | String (enum) | Sí | `publicado` o `borrador` (eliminar borra el documento) |
| `waterproof` | Boolean | Sí | Por defecto `false` |
| `destacado` | Boolean | Sí | Por defecto `false` |
| `ordenDestacado` | Int | No | Orden en la sección de destacados |
| `fotos` | Array (hasta 5) | Sí, al publicar | `[{ publicId, url, ancho, alto, orden }]` |
| `publicadoEn` | Date | No | Se usa para la etiqueta "Nuevo" |
| `creadoEn`, `actualizadoEn` | Date | Sí | Auditoría básica |

El **precio final** y la **disponibilidad** que ve la clienta no se guardan: los calcula la API en cada consulta, a partir de `precio`, `descuento`, `stock` y `modoDisponibilidad`. Así nunca quedan desactualizados.

### Documento de `materiales`

`nombre` ("Acero blanco"), `durabilidad`, `color`, `resistenciaAgua`, `idealPara`, `cuidados` y `waterproofPorDefecto` (si es `true`, el panel marca Waterproof al elegir ese material).

### Documento de `colecciones`

`nombre`, `slug`, `descripcion` y `orden`.

### Índices

| Colección | Índice | Para qué |
| --- | --- | --- |
| `productos` | `slug` único | Abrir la ficha por URL y evitar duplicados |
| `productos` | `{ estado, categoria }` | El catálogo filtrado por categoría |
| `productos` | `{ destacado, ordenDestacado }` | La sección de destacados del inicio |
| `productos` | Índice de texto en `nombre` y `descripcion` | La búsqueda |
| `admins` | `usuario` único | El login |
| `intentosLogin` | TTL en `creadoEn` (15 minutos) | Que los intentos viejos se borren solos |

### Para tu documentación

En el Word, esto va en el punto 12 con un **diagrama de colecciones**: una caja por colección con sus campos y flechas para las referencias (producto → material, producto → colección). Las fotos se dibujan dentro de la caja de producto para mostrar que están embebidas. Se puede hacer en draw.io o con la vista de esquema de MongoDB Compass.

## Seguridad

La seguridad se resuelve en el servidor (las funciones de Netlify), nunca solo en el front: todo lo que corre en el navegador se puede ver y modificar. En el código, cada medida lleva un comentario que empieza con `// SEGURIDAD:` y explica qué ataque evita, para poder encontrarlas todas buscando esa palabra.

**Sobre la inyección:** este proyecto no usa SQL, así que no hay *SQL injection*, pero MongoDB tiene su equivalente: la **inyección NoSQL**. Si un endpoint recibe `{ "usuario": { "$ne": null } }` en lugar de un texto y lo pasa directo a la consulta, Mongo lo interpreta como "cualquier usuario" y se podría entrar sin contraseña. Por eso nada de lo que manda el navegador llega a una consulta sin validar antes su tipo.

### Medidas

| Riesgo | Medida | Dónde |
| --- | --- | --- |
| Inyección NoSQL | Validar cada dato con Zod (tipo, largo, formato) y rechazar cualquier clave que empiece con `$` o tenga un punto. Los ids se validan con `ObjectId.isValid` | `_lib/validacion.js`, al inicio de cada función |
| Contraseñas robadas | Se guardan con **bcrypt** (costo 12), nunca en texto plano. Mínimo 10 caracteres | `_lib/auth.js` |
| Fuerza bruta en el login | Máximo 5 intentos fallidos cada 15 minutos por IP y usuario. Mismo mensaje para usuario o contraseña incorrectos | `admin-login.js` + colección `intentosLogin` |
| Robo de la sesión (XSS) | La sesión es un JWT firmado dentro de una cookie `HttpOnly` (JavaScript no la puede leer), `Secure` (solo HTTPS) y `SameSite=Strict`. Dura 8 horas | `_lib/auth.js` |
| Acciones hechas desde otro sitio (CSRF) | `SameSite=Strict` y, en cada endpoint de administración, se exige el encabezado `X-Requested-With` y que el origen sea el de la tienda | `_lib/auth.js` |
| XSS (código inyectado en textos) | React escapa todo el texto. Prohibido usar `dangerouslySetInnerHTML`. Las descripciones se guardan como texto plano | Todo el front |
| Endpoints de administración sin protección | Cada función de `admin-*` verifica la sesión antes de hacer cualquier cosa | Primera línea de cada `admin-*.js` |
| Subidas a la cuenta de Cloudinary | Subida firmada: la firma la da la API solo con sesión, para la carpeta del proyecto y con tipos y tamaño limitados | `cloudinary-firma.js` |
| Claves en el código | Todas las claves en variables de entorno de Netlify. `.env` en `.gitignore` y un `.env.example` sin valores | Raíz del proyecto |
| Errores que revelan información | Al navegador solo llega un mensaje genérico; el detalle va al log de Netlify | `_lib/respuestas.js` |
| Clickjacking y otros | Encabezados de seguridad: `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options`, `Referrer-Policy`, `Strict-Transport-Security` | `netlify.toml` |
| Acceso a la base | Usuario de Atlas con permisos solo sobre esta base (no administrador). Contraseña larga y aleatoria | Configuración de Atlas |
| Datos de más en las respuestas | La API pública devuelve solo los campos necesarios: nunca `stock` exacto, borradores ni datos del admin | `productos.js` |

### Cuenta de la administradora

- **No hay registro público.** La usuaria se crea una sola vez con un script local (`npm run crear-admin`), que pide usuario y contraseña por consola.
- Desde el panel, la dueña **cambia su contraseña** sola (pide la actual).
- **Recuperación de contraseña** para que no dependa de vos: un enlace "Olvidé mi contraseña" manda un mail al correo de la marca con un link de un solo uso que vence en 30 minutos. El mail se envía con Resend (plan gratuito), desde la función admin-recuperar.js. Su clave va en una variable de entorno y la cuenta la crea Sofía. El mail de destino es el de la marca, así cualquiera que maneje ese correo (la dueña o su hermana) puede recuperar el acceso. La respuesta del endpoint es siempre la misma, exista o no el usuario, para no revelar qué cuentas existen.

### Chequeo antes de publicar

- [ ] Probar el login con `{"usuario": {"$ne": null}}` en Postman: tiene que dar 400
- [ ] Llamar a cada endpoint `admin-*` sin cookie: todos tienen que dar 401
- [ ] Seis intentos fallidos seguidos: el sexto tiene que dar 429
- [ ] Buscar en el repo que no haya claves (`git grep -i secret`)
- [ ] Revisar los encabezados con [securityheaders.com](https://securityheaders.com)
- [ ] Cargar un producto con `<script>alert(1)</script>` como nombre: tiene que verse como texto

Estos casos van también en el plan de pruebas de la documentación y como tests automáticos.

## Panel, ramas y deploys

### Dónde vive el panel

El panel va en el **mismo proyecto de Netlify y el mismo dominio**, en una ruta sin enlaces (`/gestion`). No hace falta otro dominio ni otro proyecto. Lo que lo hace seguro no es estar separado, sino esto:

- Quien entra a `/gestion` sin sesión solo ve el formulario de login.
- Todos los datos y acciones del panel pasan por los endpoints `admin-*`, que exigen la sesión en el servidor. Aunque alguien vea el código del panel, sin sesión no puede leer ni cambiar nada.
- El código del panel se carga aparte (*lazy loading* con `React.lazy`), así no viaja en la tienda ni le suma peso a quien compra.
- La ruta tiene `noindex` y está en `robots.txt`, para que no aparezca en Google.

En tu proyecto de práctica el problema no era que estuviera en el mismo lugar, sino que el servidor no verificaba la sesión. Esa es la diferencia.

Si en el futuro quisieran separarlo (por ejemplo `admin.nacaratelier.com.ar`), se puede crear como un subdominio del mismo dominio que apunta a otro proyecto de Netlify, sin comprar otro dominio. Para este proyecto no hace falta.

### Ramas

- **`develop`:** donde se trabaja todos los días. Acá van todos los commits.
- **`main`:** solo lo que está probado y listo para publicar. Se actualiza con un merge (o pull request) desde `develop`.
- Para cambios grandes se puede abrir una rama `feature/nombre` desde `develop` y volver a `develop` cuando esté lista.

### Deploys y créditos de Netlify

En el plan gratis, cada deploy a producción cuesta 15 de los 300 créditos mensuales. Configuración para gastar solo lo necesario:

1. *Project configuration → Build & deploy → Branches and deploy contexts:* **Production branch** = `main`, **Branch deploys** = ninguna. Así, un push a `develop` no publica nada.
2. *Deploy Previews:* desactivadas, salvo que quieras ver un PR publicado antes de mergearlo.
3. Trabajar en local con `netlify dev`, que levanta el front y las funciones juntos en tu compu sin gastar créditos.
4. Mergear a `main` solo cuando haya un conjunto de cambios listo, no por cada arreglo.

Los productos, las fotos y el stock se cargan desde el panel y **no generan deploys**: solo cuesta un deploy cuando cambia el código.

**Después de terminar, ¿sigue gastando?** Sí, pero poco. Las visitas consumen créditos por pedidos y por tráfico: 2 créditos cada 10.000 pedidos y 20 créditos por GB ([precios](https://www.netlify.com/pricing/)). Las fotos salen de Cloudinary, así que Netlify solo sirve el código de la página, que se guarda en la caché del navegador. Con unas 1.000 visitas por mes serían unos 15 créditos, más lo que gasten los deploys. En *Usage* de Netlify se ve el consumo real.

### Quién hace qué

| Tarea | Responsable |
| --- | --- |
| Código, estructura, tests, comentarios y documentación del código | Claude Code |
| Commits, ramas y merges | Sofía |
| Deploys y configuración de Netlify | Sofía |
| Cuentas y claves de MongoDB Atlas, Cloudinary y Resend | Sofía |
| Compra del dominio en NIC Argentina | La dueña (lo paga ella) |
| Carga de productos, stock y descuentos | La dueña, desde el panel |

## Instrucciones para Claude Code

Este doc es la referencia del proyecto. Claude Code escribe el código, la estructura, los tests y la documentación del código. **No hace commits, merges ni deploys, ni crea cuentas de servicios**: eso lo hace Sofía.

### Stack

- Front: React + Vite, JavaScript (sin TypeScript), CSS propio con variables (sin frameworks de componentes), React Router.
- Back: Netlify Functions en Node.js, driver oficial de MongoDB, Zod, bcrypt, jsonwebtoken, SDK de Cloudinary.
- Tests: Vitest, Supertest o llamadas directas a las funciones, `mongodb-memory-server`, React Testing Library y Playwright.
- Calidad: ESLint y Prettier. CI con GitHub Actions que corre lint y tests en cada push a `develop` y en cada pull request a `main`.

### Estructura de carpetas

```text
src/
  tienda/            páginas y componentes públicos
  gestion/           panel (carga diferida con React.lazy)
  compartido/        componentes, estilos y utilidades comunes
  estilos/           variables de color y tipografía
netlify/functions/
  productos.js, producto.js, colecciones.js, materiales.js, configuracion.js
  admin-login.js, admin-logout.js, admin-sesion.js, admin-password.js, admin-recuperar.js
  admin-productos.js, admin-stock.js, admin-descuentos.js
  admin-colecciones.js, admin-materiales.js, admin-configuracion.js
  cloudinary-firma.js
  _lib/              db.js, auth.js, validacion.js, respuestas.js, cloudinary.js, precios.js
scripts/             crear-admin.js, cargar-datos-prueba.js, crear-indices.js
tests/               unit/, integracion/, e2e/
docs/                arquitectura.md, api.md, modelo-de-datos.md, seguridad.md
```

### Reglas del código

- **Comentarios abundantes y en español.** Cada archivo empieza con un bloque que explica qué hace, quién lo usa y qué recibe y devuelve. Cada función tiene un comentario corto. Lo que no sea obvio se explica en línea.
- Cada medida de seguridad lleva `// SEGURIDAD:` con el ataque que evita (ver la sección Seguridad).
- Nombres en español para el dominio (`producto`, `stock`, `coleccion`); palabras técnicas en inglés cuando es lo habitual (`handler`, `token`).
- Las reglas de negocio viven en el servidor (`_lib/precios.js` calcula precio final y disponibilidad) y tienen tests unitarios.
- Respuestas HTTP con códigos correctos: 200, 201, 400, 401, 404, 405, 409, 429 y 500, siempre en JSON con `{ error }` o los datos.
- Al terminar cada parte, explicar qué se hizo y qué medidas de seguridad se agregaron, para que Sofía lo revise antes de su commit.

### Diseño

- **Mobile first:** casi todas las visitas llegan desde Instagram en el celular. Se diseña primero para 375 px de ancho y después se adapta a pantallas grandes. Botones de al menos 44 px de alto y el botón de WhatsApp siempre a mano.
- Colores, tipografías, elementos y tono: los de la sección "Identidad de marca". Textos con el estilo del catálogo, en voseo y en plural femenino.
- **Original, no genérico:** evitar las plantillas de siempre (degradados, tarjetas con sombras grandes, iconos de colores, hero con botón gigante). Inspirarse en el catálogo: fotos grandes sobre fondo arena, mucho aire, líneas finas con la estrella de cuatro puntas, títulos serif espaciados. Es una primera propuesta; la dueña va a opinar sobre referencias.
- Accesibilidad: textos alternativos en las fotos, contraste suficiente, navegación con teclado en el panel.

### Pendientes que no bloquean

- Envíos: forma y costos, a confirmar. Mientras tanto, la sección "Cómo comprar" dice que el envío se coordina por WhatsApp.
- Condiciones exactas de los cambios.
- Logo en alta calidad y fotos reales: se usan las del catálogo como provisorias.

## Plan hasta el 18 de diciembre

La meta para el 18 es tener la tienda y el panel funcionando y publicados, con datos de prueba y la documentación base escrita. Las fotos reales, los textos finales y el dominio pueden llegar después sin tocar el código. El código lo hacemos en Claude Code; vos revisás cada parte, la probás y hacés los commits.

### Miércoles 16: documentación base y estructura

- [x] Pasarme el Instagram de la marca para sacar colores, tipografía y tono de las descripciones
- [ ] Responder las preguntas de la última sección (o mandarle las de la clienta a la dueña)
- [ ] Escribir en Word: introducción, objetivos, alcance, requisitos funcionales y no funcionales (con la guía de abajo)
- [ ] Crear las cuentas de MongoDB Atlas y Cloudinary, idealmente con un mail de la marca, así quedan a nombre de ellas
- [ ] Crear el repositorio y la estructura del proyecto (React + Vite + Netlify Functions)
- [ ] Definir el modelo de datos (productos, colecciones, materiales, admin) y la guía de estilos

### Jueves 17: la tienda y el panel

- [ ] API: productos, colecciones y materiales (público) y login (admin)
- [ ] Tienda: inicio, catálogo con filtros, ficha de producto, lista de consulta y "Cuidá tu joya"
- [ ] Panel: login, alta, edición y archivo de productos con subida de fotos a Cloudinary
- [ ] Panel: botones de stock (− y +) y aviso de stock bajo
- [ ] Cargar 10 a 15 productos de prueba tomados del catálogo
- [ ] Escribir en Word: casos de uso, modelo de datos y arquitectura

### Viernes 18: calidad, publicación y cierre

- [ ] Tests de la API, de componentes y de punta a punta (consulta por WhatsApp, alta de producto y cambio de stock)
- [ ] Workflow de GitHub Actions corriendo los tests
- [ ] Revisión de seguridad (checklist de la sección de seguridad)
- [ ] Deploy en Netlify con las variables de entorno cargadas
- [ ] Revisión en el celular y ajustes de diseño
- [ ] README del repositorio y manual de uso del panel para la dueña
- [ ] Escribir en Word: plan de pruebas con resultados, seguridad y deploy

### Después del 18 (sin apuro)

- Cargar los productos reales con tu amiga y enseñarle a usar el panel.
- Comprar el dominio y conectarlo a Netlify.
- Reunir sus comentarios y armar la lista de mejoras para una versión 2 (Mercado Pago, cupones, etc.).
- Sumar el proyecto a tu portfolio y a tu CV.

## Preguntas abiertas

Con estas respuestas se cierran el alcance y los requisitos. Las que no sepas ahora pueden quedar como supuestos en la documentación.

### Para vos

- [x] Link al Instagram de la marca
- [x] Cómo termina la compra: catálogo de consulta por WhatsApp, sin pago en la página
- [ ] Confirmar: cuando dice que "en la página va a haber Mercado Pago", ¿alcanza con mostrarlo como medio de pago aceptado, o quiere un link o QR de pago? Se tomó lo primero

### Para tu amiga

- [ ] Archivo del logo en buena calidad (PNG con fondo transparente o SVG)
- [ ] Confirmar el número de WhatsApp para las consultas (en el catálogo figura 261 250-8683)
- [ ] ¿Los productos tienen variantes (largo, cordón o cadena, color de piedra) o cada modelo es uno solo?
- [ ] ¿Quiere mostrar "Últimas unidades" o solo "Disponible" y "Agotado"?
- [ ] Formas y costos de envío (a todo el país y dentro de Mendoza) y si hay retiro en persona
- [ ] Política de cambios y devoluciones
- [ ] Texto para "Nosotras"
- [ ] Las placas de materiales completas (las 5 del posteo fijado)
- [ ] Fotos de los productos en buena calidad (las del catálogo sirven si tiene los originales)
- [ ] Mail de la marca para crear las cuentas de los servicios
- [ ] Si quiere dominio propio, por ejemplo `nacaratelier.com.ar` (verificar disponibilidad en nic.ar)
- [x] Categorías: anillos, pulseras, collares y aros
- [x] Medios de pago: efectivo, transferencia y Mercado Pago
- [x] Stock: lo maneja ella a mano desde el panel; compra de a 5 o 10 unidades
- [x] Nombre en la página: Nacar Atelier, sin acento
