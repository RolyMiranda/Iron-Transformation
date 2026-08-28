---
name: Marcadores de migraciones
description: Regla para tablas auxiliares usadas por migraciones idempotentes.
---

Toda tabla auxiliar que una migración de arranque use como marcador debe declararse también en el esquema de Drizzle.

**Why:** Drizzle interpreta una tabla existente pero ausente del esquema como una eliminación y el validador puede bloquear el push o pedir una operación destructiva.

**How to apply:** Antes de validar un cambio, compara las tablas auxiliares con `lib/db/src/schema`; usa el push normal y evita `--force` cuando la diferencia implique borrar una tabla con registros.