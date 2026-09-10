---
name: Seguridad al sincronizar esquema
description: Evita pérdida de datos cuando el estado de Drizzle no representa todas las columnas históricas de la base.
---

No usar `drizzle-kit push --force` cuando el diff propone eliminar columnas no relacionadas con el cambio actual. Implementar la nueva estructura mediante una migración aditiva, idempotente y versionada.

**Why:** Una sincronización para añadir una tabla detectó columnas históricas con datos como eliminables. Forzar el diff habría borrado información ajena al trabajo solicitado.

**How to apply:** Revisar siempre el resumen de pérdida de datos. Si aparecen eliminaciones inesperadas, detener el push, conservar las columnas y añadir únicamente `CREATE TABLE IF NOT EXISTS` o `ADD COLUMN IF NOT EXISTS` para el cambio requerido.