---
name: Catálogo SEO dinámico
description: Regla para mantener el inventario SEO sincronizado con las rutas públicas y el contenido administrable.
---

El SEO Manager debe construir su inventario combinando rutas estáticas con las entidades dinámicas que generan URLs públicas. Los productos, proyectos y páginas locales no deben requerir un registro manual separado para aparecer en la configuración SEO.

**Why:** una página administrable nueva puede quedar publicada sin title, description, canonical o schema si el contenido y el SEO se mantienen en listas independientes.

**How to apply:** cuando se agregue un nuevo tipo de contenido con una URL pública, incluirlo en el catálogo dinámico y hacer que su página consuma los metadatos guardados mediante el endpoint público de SEO. Los productos y proyectos usan slugs persistentes derivados de su nombre/título; los IDs quedan solo para relaciones internas y compatibilidad con URLs antiguas.