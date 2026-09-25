---
name: JSON-LD guardado como script
description: Compatibilidad al normalizar metadata JSON-LD persistida en el editor SEO.
---

El campo de schema SEO puede guardar el elemento completo `<script type="application/ld+json">…</script>`, no solo el objeto JSON. Para normalizarlo, extrae el JSON del elemento, procesa campos como `areaServed` y `serviceArea`, y conserva el wrapper al devolverlo. Un fallback de reemplazo de texto no garantiza que los valores persistidos dentro del JSON se corrijan.

**Why:** Los registros SEO existentes pueden conservar áreas antiguas aunque los valores predeterminados y la configuración del negocio ya estén actualizados.

**How to apply:** Al cambiar metadata pública guardada, prueba una página cuyo `schemaMarkup` real esté envuelto en `<script>`; verifica el JSON devuelto y no solo el valor predeterminado del catálogo.