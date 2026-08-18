---
name: Remitente Resend
description: Compatibilidad entre el dominio verificado en Resend y el remitente guardado en marketing
---

Cuando el proveedor es Resend, la dirección `From` debe pertenecer al dominio autenticado. Las direcciones públicas de Gmail/Yahoo y valores como `yourdomain.com` no son remitentes válidos para el dominio verificado de Iron Transformation. Además, agregar un dominio en Resend no equivale a verificarlo: la verificación requiere que los registros DNS publicados coincidan y que Resend reporte el dominio como `verified`.

**Why:** Resend rechaza el envío durante la prueba si el dominio del `From` no coincide, aunque la conexión de Replit aparezca como conectada. Una interfaz que usa “test enviado” como indicador de dominio oculta si el problema real es DNS, dominio ausente o credencial.

**How to apply:** Validar y normalizar el dominio del remitente de la misma forma en servidor y panel antes de guardar o probar; una UI que reemplaza visualmente un remitente inválido no debe dejar que el servidor intente enviar con el valor viejo. Consultar `/domains` cuando haya permisos y distinguir conexión, verificación DNS y test de envío. Usar una dirección del dominio autenticado y reiniciar la confirmación después de cualquier cambio de remitente.