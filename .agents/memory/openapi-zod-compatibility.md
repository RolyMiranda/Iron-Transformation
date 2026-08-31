---
name: OpenAPI y Zod
description: Compatibilidad entre formatos OpenAPI y la versión de Zod usada por Orval.
---

El generador Orval puede traducir `format: email` o `format: uuid` a helpers (`zod.email()`/`zod.uuid()`) que no existen en algunas versiones Zod 3 instaladas en el workspace. Las validaciones semánticas deben conservarse en los endpoints del servidor aunque el contrato generado use cadenas compatibles.

**Why:** La regeneración completa de clientes quedó bloqueada hasta retirar esa traducción incompatible.

**How to apply:** Antes de ejecutar codegen, comprobar el resultado generado contra la versión real de Zod; dejar validaciones semánticas en las rutas cuando el generador no pueda expresarlas de forma compatible.