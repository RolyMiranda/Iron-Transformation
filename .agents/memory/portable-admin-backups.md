---
name: Portable admin backups
description: Regla de seguridad para exportaciones administrativas usadas durante migraciones de base de datos.
---

Los respaldos administrativos portables deben conservar datos operativos, contenido y configuración no secreta, pero nunca transportar contraseñas, tokens, secretos de configuración, sesiones, credenciales de proveedores ni identificadores sensibles de Stripe/SMS/OAuth.

**Why:** El archivo descargado contiene PII y puede salir del entorno de la aplicación; convertirlo en una copia de credenciales aumentaría el impacto de una pérdida o migración insegura.

**How to apply:** Incluir metadatos de administradores sin hashes de contraseña y declarar las exclusiones dentro del JSON. Las contraseñas y conexiones externas se recrean o reautorizan después de migrar.

La restauración debe aceptar únicamente el formato portable versionado, insertar de forma idempotente sin borrar ni sobrescribir registros actuales y dejar las cuentas administrativas nuevas inactivas hasta que se les asigne una contraseña nueva.

**Why:** Una importación de migración debe poder repetirse con seguridad y no debe permitir que un archivo antiguo o manipulado desactive, reemplace o bloquee la operación existente.

**How to apply:** Validar versión y grupos permitidos en el API, confirmar la acción en el panel y reportar cuántos administradores requieren restablecimiento después de importar.

Los respaldos completos pueden superar el límite JSON global del API y contienen campos timestamp menos comunes (`lastRunAt`, `readAt`, `lastMessageAt`, etc.); la ruta de importación necesita un límite mayor y normalización explícita de todos esos campos antes de pasar filas a Drizzle.

**Why:** Un respaldo válido de unos cientos de KB falló antes de llegar a la transacción por `413`, y después falló al encontrar un timestamp no convertido; ambos errores son silenciosos desde el selector de archivos del panel.

**How to apply:** Mantener el parser ampliado únicamente en `/api/admin/data-backup/import` y actualizar la lista de fechas cuando se agreguen columnas timestamp a cualquiera de los grupos exportables.