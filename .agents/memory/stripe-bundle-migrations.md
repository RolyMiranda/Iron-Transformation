---
name: Stripe bundle migrations
description: Restricción de empaquetado para stripe-replit-sync y sus migraciones SQL.
---

`stripe-replit-sync` resuelve sus migraciones SQL desde una carpeta `migrations` relativa al módulo en tiempo de ejecución. En el despliegue de artefactos, los `node_modules` externos pueden podarse, así que el código debe ir dentro del bundle del API y sus archivos SQL deben copiarse a `dist/migrations`.

**Why:** El API puede compilar correctamente y aun así fallar al arrancar cuando el empaquetador elimina los archivos SQL que la librería busca mediante una ruta relativa.

**How to apply:** No externalizar `stripe-replit-sync` en esbuild. Después del build, copiar sus migraciones SQL a `artifacts/api-server/dist/migrations` y probar el comando de producción sin depender de `node_modules` del paquete.