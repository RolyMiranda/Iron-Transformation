---
name: Home gallery management
description: Recent Work / Fresh from Our Shop is a persistent admin-managed image gallery independent from shop availability.
---

La galería de Home debe vivir en una colección persistente propia, con orden, visibilidad y alt text editables desde administración. No debe depender de productos ni de una lista fija de URLs en el frontend.

**Why:** La tienda puede pausarse mientras el estudio sigue necesitando prueba visual y contenido SEO; reutilizar el bloque de productos ocultaría trabajo reciente y mezclaría dos estados comerciales distintos.

**How to apply:** Cuando se desactive `shopEnabled`, ocultar tanto la sección comercial como la consulta de productos, pero mantener la galería y contenido de servicios/consulta. Las imágenes deben poder subirse, ocultarse, reordenarse y quitarse desde `/admin/home-gallery`.