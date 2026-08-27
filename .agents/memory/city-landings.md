---
name: City landing page system
description: Regla editorial para páginas locales de Iron Transformation con layouts variados y galerías honestas.
---

Las páginas `/services/:city` usan cinco composiciones visuales según el perfil de la ciudad y copy editorial específico, pero comparten CTAs, servicios y proceso para mantener la conversión consistente. La galería elige imágenes de forma determinista desde el portafolio completo y prioriza coincidencias locales cuando existen.

**Why:** Las páginas locales repetidas con solo el nombre de la ciudad crean una experiencia débil y pueden parecer contenido duplicado; además, antes de etiquetar proyectos por ciudad no se debe presentar trabajo estatal como si fuera una instalación local.

**How to apply:** Mantén las diferencias en datos editoriales y variantes visuales, no en rutas duplicadas. Si no hay proyectos etiquetados en una ciudad, describe héroe y galería como selección/inspiración del estudio y no como trabajo instalado allí. Usa títulos, descripciones y `seoSlug` únicos por ciudad.

La estrategia aprobada mantiene indexables todas las páginas públicas de servicio por ciudad en Florida; no reducir la cobertura geográfica automáticamente por recomendaciones generales de SEO.

**Why:** El negocio quiere captar búsquedas de todo Florida y confirmó explícitamente que todas sus páginas estatales deben permanecer indexables.

**How to apply:** Mantén cada ciudad válida en el prerender, sitemap, metadata y enlaces internos. Si se revisa la estrategia local, mejora la diferenciación y la evidencia de cada página antes de aplicar `noindex` o eliminar rutas.