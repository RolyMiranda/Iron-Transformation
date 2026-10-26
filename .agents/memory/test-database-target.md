---
name: Destino de datos de pruebas
description: Verificar que las cuentas de prueba se creen en la misma conexión que usa el API.
---

Antes de concluir que el login está roto por una cuenta sembrada por el probador, verificar que su conexión de datos coincida con la conexión real del API.

**Why:** una siembra con hashes válidos desde la conexión del probador devolvió 401; las mismas pruebas funcionaron al crear cuentas temporales mediante la conexión y el helper de contraseñas del propio API.

**How to apply:** crear fixtures temporales a través de la conexión de la aplicación, comprobar el login sin consultar credenciales existentes y limpiar solo los registros temporales identificados al terminar.
