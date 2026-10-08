---
name: Seguridad al sincronizar esquema
description: Evita pérdida de datos cuando el estado de Drizzle no representa todas las columnas históricas de la base.
---

No usar `drizzle-kit push --force` cuando el diff propone eliminar columnas no relacionadas con el cambio actual. Si son columnas históricas que siguen en la base, conserva sus declaraciones Drizzle con tipos exactos antes de reintentar el push normal; así se aplica el cambio aditivo sin borrar datos. Si no se pueden identificar con seguridad, detenerse y usar una migración aditiva, idempotente y versionada.

**Why:** Una sincronización para añadir un campo de recogida detectó columnas históricas de SMS con datos como eliminables. Al restaurar sus definiciones exactas en el esquema, el push normal añadió solo el campo solicitado sin borrar información ajena al trabajo.

**How to apply:** Revisar siempre el resumen de pérdida de datos. Consultar `information_schema` para verificar tipo, nulabilidad y default de columnas huérfanas. No forzar ni aplicar DDL manual a ciegas; conservar las definiciones cuando aún sean parte de la base y reintentar el flujo normal. Si su forma no es verificable, dejar el cambio sin aplicar hasta preparar una migración aditiva específica.