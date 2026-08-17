---
name: Persistencia de recomendaciones SEO
description: Regla para el flujo de aprobación, aplicación y reversión de SEO.
---

Una recomendación SEO tiene dos pasos deliberados: aprobar guarda la decisión editorial; aplicar guarda el valor en la página SEO, registra el cambio y actualiza el estado en una sola transacción. El panel debe mantener visible el resultado después de cada acción y tras recargar.

**Why:** si aprobar o aplicar solo cambia el estado visual, o si las escrituras quedan separadas, el administrador puede creer que se guardó mientras el JSON-LD no llega a la página pública.

**How to apply:** las mutaciones de schema deben validar JSON-LD antes de persistirlo, escribir en `seo_pages`, registrar `seo_change_log` y comprobar el resultado mediante `seo/page-metadata`.