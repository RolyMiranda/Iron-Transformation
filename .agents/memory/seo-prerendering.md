---
name: SEO prerendering
description: La app React entrega una capa HTML semántica por ruta antes de cargar JavaScript.
---

Las rutas públicas se prerenderizan durante el build y también se transforman en desarrollo: cada HTML inicial incluye título, description, canonical, Open Graph, JSON-LD, H1, copy, enlaces de servicios y CTA. React reemplaza esa capa al hidratar la aplicación interactiva.

**Why:** La aplicación usa `createRoot` y los crawlers que no ejecutan JavaScript veían un `#root` vacío y metadatos genéricos, debilitando especialmente las landings locales.

**How to apply:** Al añadir una ruta indexable, agrégala al catálogo de la capa SEO y a las rutas prerenderizadas. Mantén el contenido inicial honesto y evita presentar datos dinámicos no disponibles durante el build como si fueran hechos confirmados.

En desarrollo y preview, Vite conserva el fallback SPA para que React pueda pintar `NotFound`, pero una URL HTML desconocida debe envolver `res.end` antes del fallback para conservar HTTP 404; asignar `statusCode` y luego llamar a `next()` no basta.

**Why:** El fallback puede reescribir el status a 200 después del middleware inicial, haciendo que una página visualmente 404 parezca válida para crawlers y herramientas técnicas.

**How to apply:** Al cambiar la configuración de Vite, prueba siempre una ruta válida, una ruta dinámica válida y una ruta desconocida con `Accept: text/html`; las dos primeras deben ser 200 y la última 404.