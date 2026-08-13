---
name: Dominio SEO público
description: Regla para evitar que valores placeholder de configuración contaminen URLs públicas de SEO.
---

El dominio público usado por sitemap, canonicals y metadatos debe normalizarse al leer la configuración, no solo definirse mediante un fallback. Valores como `yourdomain.com` o `example.com` se consideran placeholders y deben reemplazarse por la URL pública real.

**Why:** Un valor placeholder persistido en la base de datos puede tener prioridad sobre el fallback del código y hacer que Google reciba URLs inválidas aunque las rutas y el sitemap funcionen.

**How to apply:** Centralizar la normalización de `siteUrl` en el servidor y reutilizarla en sitemap, perfil público y metadata; mantener `robots.txt` y los canonicals del frontend alineados con el mismo dominio.