---
name: Stripe bundle migrations
description: Restricción de empaquetado para stripe-replit-sync y sus migraciones SQL.
---

`stripe-replit-sync` resuelve sus migraciones SQL desde una carpeta `migrations` relativa al módulo en tiempo de ejecución. En el despliegue de artefactos, los `node_modules` externos pueden podarse, así que el código debe ir dentro del bundle del API y sus archivos SQL deben copiarse a `dist/migrations`.

**Why:** El API puede compilar correctamente y aun así fallar al arrancar cuando el empaquetador elimina los archivos SQL que la librería busca mediante una ruta relativa.

**How to apply:** No externalizar `stripe-replit-sync` en esbuild. Después del build, copiar sus migraciones SQL a `artifacts/api-server/dist/migrations` y probar el comando de producción sin depender de `node_modules` del paquete.

El servidor HTTP debe escuchar antes de iniciar Stripe sync, backfill, tracking o automatizaciones. Los probes de Promote pueden llegar al prefijo del artefacto (`/api`) además de la ruta específica configurada; ambas rutas deben devolver 200 sin depender de la base de datos.

**Why:** El proceso anterior no abría el puerto hasta completar trabajo externo y la promoción agotaba el tiempo aunque el build fuera correcto.

**How to apply:** Registrar un endpoint mínimo `/api` antes de middleware con consultas y lanzar las tareas de inicialización en segundo plano después de `app.listen()`, registrando errores sin terminar el proceso HTTP.