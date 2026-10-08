---
name: Pruebas nativas del API
description: Convenciones del runner de pruebas TypeScript basado en Node incluido en el API.
---

Las pruebas unitarias del API se ejecutan con el runner nativo de Node y type stripping, no con Vitest ni Jest; los imports locales de los tests deben ser resolubles por Node y TypeScript. El modo strip-only tampoco transforma propiedades de parámetro ni resuelve imports de workspace que dependan de imports de directorio.

**Why:** Node resuelve ESM de forma más estricta que el bundler del API, no acepta imports locales sin extensión y su strip-only no transforma todas las construcciones TypeScript.

**How to apply:** Mantener el script de tests con `node --experimental-strip-types --test`, usar imports locales `.ts` en los tests y conservar `allowImportingTsExtensions` en el tsconfig del API. Para probar funciones que cargan paquetes workspace, usar el runner configurado o un bundle de prueba en vez de importar el módulo fuente directamente.