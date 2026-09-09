---
name: Portable admin backups
description: Regla de seguridad para exportaciones administrativas usadas durante migraciones de base de datos.
---

Los respaldos administrativos portables deben conservar datos operativos, contenido y configuración no secreta, pero nunca transportar contraseñas, tokens, secretos de configuración, sesiones, credenciales de proveedores ni identificadores sensibles de Stripe/SMS/OAuth.

**Why:** El archivo descargado contiene PII y puede salir del entorno de la aplicación; convertirlo en una copia de credenciales aumentaría el impacto de una pérdida o migración insegura.

**How to apply:** Incluir metadatos de administradores sin hashes de contraseña y declarar las exclusiones dentro del JSON. Las contraseñas y conexiones externas se recrean o reautorizan después de migrar.