---
name: Borradores editoriales SEO
description: Límites de publicación y reversión para versiones editoriales completas.
---

Los borradores editoriales versionados se aplican únicamente a páginas de `site_pages` ya configuradas y activas; no alteran las asignaciones de proyectos ni otros campos de la página. Cada versión guarda una copia base, un hash del contenido propuesto y evidencia textual. Publicar exige aprobación explícita, la versión más reciente y que el contenido público coincida con la base guardada. Revertir solo procede si la página todavía coincide con el contenido de esa versión publicada. Las escrituras críticas deben usar condiciones de actualización para evitar sobrescribir cambios concurrentes.

**Why:** la edición SEO no debe reemplazar cambios nuevos de contenido ni afectar el portafolio; hashes más condiciones optimistas convierten esos conflictos en una operación rechazada, no en pérdida de datos.

**How to apply:** al extender el flujo, mantener las fases de guardar, aprobar, publicar y revertir separadas; exigir evidencia en creación/aprobación y devolver conflicto cuando cambie la base, el estado o la página durante la operación.
