---
name: SEO prerendering
description: La app React entrega una capa HTML semántica por ruta antes de cargar JavaScript.
---

Las rutas públicas se prerenderizan durante el build y también se transforman en desarrollo: cada HTML inicial incluye título, description, canonical, Open Graph, JSON-LD, H1, copy, enlaces de servicios y CTA. React reemplaza esa capa al hidratar la aplicación interactiva.

**Why:** La aplicación usa `createRoot` y los crawlers que no ejecutan JavaScript veían un `#root` vacío y metadatos genéricos, debilitando especialmente las landings locales.

**How to apply:** Al añadir una ruta indexable, agrégala al catálogo de la capa SEO y a las rutas prerenderizadas. Mantén el contenido inicial honesto y evita presentar datos dinámicos no disponibles durante el build como si fueran hechos confirmados.