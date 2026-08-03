---
name: Stripe bundle migrations
description: Restricción de empaquetado para stripe-replit-sync y sus migraciones SQL.
---

`stripe-replit-sync` resuelve sus migraciones SQL desde la carpeta `dist/migrations` de su propio paquete en tiempo de ejecución. Si esbundilado dentro del bundle del API, `runMigrations()` puede crear un esquema `stripe` vacío y luego fallar al registrar el webhook porque faltan tablas como `stripe.accounts`.

**Why:** El API puede compilar correctamente y aun así fallar al arrancar cuando el empaquetador elimina los archivos SQL que la librería busca mediante una ruta relativa.

**How to apply:** Externalizar `stripe-replit-sync` en esbuild y verificar después del arranque que existen `stripe._migrations`, `stripe.accounts` y `stripe.payment_intents`.