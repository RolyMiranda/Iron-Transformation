---
name: External build requirements
description: Variables y pasos necesarios para validar el monorepo fuera del workflow de desarrollo.
---

El build del frontend requiere `PORT` y `BASE_PATH`; el API typecheck puede necesitar regenerar primero las declaraciones de `lib/db` con `tsc -p lib/db/tsconfig.json`.

**Why:** La configuración de Vite valida esas variables al cargar y el API puede leer declaraciones compiladas antiguas del paquete DB aunque el esquema fuente ya esté actualizado.

**How to apply:** Antes de empaquetar o validar producción, ejecutar la generación de declaraciones DB y usar `PORT=<puerto> BASE_PATH=/` para el build del frontend.