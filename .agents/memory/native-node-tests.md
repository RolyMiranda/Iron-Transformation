---
name: Pruebas nativas del API
description: Convenciones del runner de pruebas TypeScript basado en Node incluido en el API.
---

Las pruebas unitarias del API se ejecutan con el runner nativo de Node y type stripping, no con Vitest ni Jest; los imports locales de los tests deben ser resolubles por Node y TypeScript.

**Why:** Node resuelve ESM de forma más estricta que el bundler del API y no acepta imports locales sin extensión durante la ejecución de tests.

**How to apply:** Mantener el script de tests con `node --experimental-strip-types --test`, usar imports locales `.ts` en los tests y conservar `allowImportingTsExtensions` en el tsconfig del API.