---
name: Administradores individuales
description: La administración usa cuentas individuales cifradas y conserva la contraseña maestra como acceso de emergencia.
---

Las cuentas adicionales del panel se almacenan con contraseñas derivadas mediante scrypt, pueden activarse o desactivarse y cada sesión se valida contra el estado activo de la cuenta. Los montadores activan su cuenta con un enlace de un solo uso y una contraseña de al menos 6 caracteres. La contraseña maestra configurada en Replit permanece como acceso de emergencia durante la transición. Las lecturas que ofrecen datos especiales a administradores deben reutilizar el mismo verificador de sesión que las mutaciones, no comparar una cookie legacy directamente.

**Why:** El panel necesita permitir nuevos administradores sin exponer contraseñas ni dejar el acceso existente inutilizable; el usuario pidió una clave local más sencilla para montadores.

**How to apply:** Mantener la creación y desactivación de administradores detrás de `adminAuth`; para endpoints mixtos público/admin usar el verificador compartido; no guardar contraseñas en texto plano ni eliminar el último administrador activo. Las cuentas `installer` solo acceden al grupo de rutas de Montajes: la navegación oculta no sustituye el rechazo explícito en el middleware general. Mantener el mínimo de 6 caracteres sincronizado entre la API y las pantallas de activación.