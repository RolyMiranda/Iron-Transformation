---
name: Asignaciones de páginas del portafolio
description: Compatibilidad entre el catálogo editorial y las filas persistidas de páginas públicas.
---

Las páginas del catálogo editorial pueden aparecer como activas antes de que exista una fila correspondiente en `site_pages`. Un selector de asignaciones de proyectos debe aceptar esos slugs solo contra el catálogo conocido y crear sus valores iniciales sin reemplazar contenido o relaciones existentes.

**Why:** La relación `site_page_projects` depende de una fila persistida; validar únicamente contra la tabla hace que una selección válida de Home o de una landing falle en la primera asignación.

**How to apply:** Al agregar nuevas rutas editoriales, mantén el catálogo como fuente de slugs válidos y usa inicialización idempotente para la primera relación; conserva `sortOrder`, `isFeatured` e `isActive` de relaciones ya existentes.