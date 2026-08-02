---
name: SMS con Twilio
description: Comportamiento de la conexión Twilio y regla de confirmación de entrega.
---

Una conexión Twilio puede aparecer como vinculada al proyecto y aun así no entregar credenciales utilizables al proxy. En ese caso la API puede devolver errores del proveedor como `Authentication Error - invalid username` o no recibir una conexión disponible.

**Why:** La prueba real del flujo mostró que el login administrativo y el endpoint de la aplicación funcionaban, pero Twilio rechazó la autenticación; marcar el registro como enviado habría dado una señal falsa al administrador.

**How to apply:** El backend debe conservar el error de Twilio, mostrarlo en el panel y cambiar a estado enviado únicamente después de una respuesta exitosa con el identificador del mensaje. La prueba reutilizable debe permanecer disponible para repetirla después de renovar la conexión o configurar un remitente SMS.