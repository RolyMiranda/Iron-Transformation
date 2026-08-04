---
name: Administradores individuales
description: La administración usa cuentas individuales cifradas y conserva la contraseña maestra como acceso de emergencia.
---

Las cuentas adicionales del panel se almacenan con contraseñas derivadas mediante scrypt, pueden activarse o desactivarse y cada sesión se valida contra el estado activo de la cuenta. La contraseña maestra configurada en Replit permanece como acceso de emergencia durante la transición.

**Why:** El panel necesita permitir nuevos administradores sin exponer contraseñas ni dejar el acceso existente inutilizable.

**How to apply:** Mantener la creación y desactivación de administradores detrás de `adminAuth`; no guardar contraseñas en texto plano ni eliminar el último administrador activo.