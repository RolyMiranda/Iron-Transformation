---
name: SEO prerendering
description: La app React entrega una capa HTML semántica por ruta antes de cargar JavaScript.
---

Las rutas públicas se prerenderizan durante el build y también se transforman en desarrollo: cada HTML inicial incluye título, description, canonical, Open Graph, JSON-LD, H1, copy, enlaces de servicios y CTA. React reemplaza esa capa al hidratar la aplicación interactiva.

**Why:** La aplicación usa `createRoot` y los crawlers que no ejecutan JavaScript veían un `#root` vacío y metadatos genéricos, debilitando especialmente las landings locales.

**How to apply:** Al añadir una ruta indexable, agrégala al catálogo de la capa SEO y a las rutas prerenderizadas. Mantén el contenido inicial honesto y evita presentar datos dinámicos no disponibles durante el build como si fueran hechos confirmados.

En publicaciones estáticas, generar el HTML de una ruta dinámica no basta: cada slug público también necesita un rewrite exacto hacia su carpeta prerenderizada; de lo contrario, el fallback global puede entregar el Home.

**Why:** Los rewrites de producción se evalúan antes de resolver los archivos estáticos y una regla `/* → /index.html` oculta los HTML específicos de proyectos o productos.

**How to apply:** El build debe descubrir y prerenderizar los slugs públicos actuales; cada slug necesita además reglas exactas en el artefacto antes del fallback SPA. Validar `og:url`, título, descripción e imagen con una petición que imite al crawler después de publicar.

En desarrollo y preview, Vite conserva el fallback SPA para que React pueda pintar `NotFound`, pero una URL HTML desconocida debe envolver `res.end` antes del fallback para conservar HTTP 404; asignar `statusCode` y luego llamar a `next()` no basta.

**Why:** El fallback puede reescribir el status a 200 después del middleware inicial, haciendo que una página visualmente 404 parezca válida para crawlers y herramientas técnicas.

**How to apply:** Al cambiar la configuración de Vite, prueba siempre una ruta válida, una ruta dinámica válida y una ruta desconocida con `Accept: text/html`; las dos primeras deben ser 200 y la última 404.

Los valores SEO editados desde administración deben inyectarse también en el HTML que entrega Vite o el servidor estático en tiempo de respuesta; la hidratación de React queda como segunda capa para navegación interna.

**Why:** La base de datos y `/api/seo/page-metadata` pueden tener un valor correcto mientras el HTML inicial conserva el schema y los metadatos compilados originalmente, dejando a crawlers sin la edición.

**How to apply:** Resolver el slug de la URL pública, consultar la metadata guardada antes de enviar el HTML, reemplazar title/meta/canonical/robots y añadir el JSON-LD administrado; comprobar el HTML con `curl`, no solo la respuesta JSON.

Las rutas dinámicas de contenido que muestran una pantalla 404 deben devolver también el estado HTTP 404; reconocer `/portfolio/:slug` o `/catalog/:slug` como ruta SPA no demuestra que el registro exista.

**Why:** Un “Dead End” con HTTP 200 es un soft-404 y puede permanecer indexado aunque la URL ya no esté en el sitemap.

**How to apply:** Antes de entregar HTML para slugs dinámicos, consultar el endpoint público del recurso; conservar 200 para registros existentes y usar 404 para registros ausentes, sin convertir una caída temporal del API en falsos 404.

Las rutas administrativas nuevas también deben registrarse en el conjunto de rutas reconocidas por Vite para que una recarga directa llegue a la SPA protegida en vez de caer en el fallback público.

**Why:** El preview resuelve primero las rutas HTML conocidas; una ruta administrativa omitida puede entregar la Home antes de que el guard de autenticación del panel se ejecute.

**How to apply:** Al añadir una pantalla bajo `/admin`, probar su URL directa sin sesión y confirmar que conserva el flujo de login, además de probar la navegación interna.

El marcado AEO de preguntas frecuentes debe describir las respuestas que el visitante realmente puede consultar; no usar un fallback compilado como prueba de contenido administrable vigente.

**Why:** Las FAQ de servicios pueden cambiar desde administración y por idioma. Un schema con respuestas diferentes del contenido visible contradice las directrices de Google y crea información comercial inconsistente.

**How to apply:** Compartir la fuente del texto público y su JSON-LD cuando sea estática. Para respuestas administrables, generar el marcado a partir del contenido resuelto que se muestra, sin inventar precios, plazos, estadísticas, reseñas ni garantías de aparición en asistentes de IA.

Los `alt` de las imágenes públicas de productos y trabajos deben usar su descripción en inglés, incluso cuando la interfaz esté en español.

**Why:** el usuario pidió verificar que el alt de cada imagen o producto sea la descripción en inglés que tenga.

**How to apply:** priorizar la descripción EN vigente sobre nombres traducidos y textos SEO generados aparte; usar un nombre en inglés como respaldo si no hay descripción. Mantener la misma regla en galerías, showroom y HTML inicial para buscadores, sin inventar descripciones.