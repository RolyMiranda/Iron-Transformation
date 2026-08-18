---
name: Remitente Resend
description: Compatibilidad entre el dominio verificado en Resend y el remitente guardado en marketing
---

Cuando el proveedor es Resend, la dirección `From` debe pertenecer al dominio autenticado. Las direcciones públicas de Gmail/Yahoo y valores como `yourdomain.com` no son remitentes válidos para el dominio verificado de Iron Transformation.

**Why:** Resend rechaza el envío durante la prueba si el dominio del `From` no coincide, aunque la conexión de Replit aparezca como conectada.

**How to apply:** Validar el dominio del remitente en servidor y en el panel antes de guardar o probar; usar una dirección del dominio autenticado y reiniciar la confirmación después de cualquier cambio de remitente.