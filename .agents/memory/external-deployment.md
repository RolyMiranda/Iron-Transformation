---
name: External Docker deployment
description: Forma soportada de desplegar Iron Transformation fuera de Replit.
---

El despliegue externo soportado usa Docker Compose con PostgreSQL, API Express y frontend Nginx. El API usa almacenamiento local persistente cuando `STORAGE_PROVIDER=local`; Replit conserva su Object Storage administrado.

**Why:** Los servidores externos no tienen el sidecar de Replit para firmar uploads ni el enrutamiento por artefactos; Compose unifica `/api`, persistencia y migraciones.

**How to apply:** Entregar `README_DEPLOY.md`, `.env.example` y `scripts/deploy.sh`; ejecutar `./scripts/deploy.sh` en el servidor, `./scripts/update.sh` para actualizaciones y `./scripts/backup.sh` antes de cambios importantes.