---
name: SMS con Twilio
description: Comportamiento de la conexión Twilio y regla de confirmación de entrega.
---

Una conexión Twilio puede aparecer como vinculada al proyecto y aun así no entregar credenciales utilizables al proxy. En ese caso la API puede devolver errores del proveedor como `Authentication Error - invalid username` o no recibir una conexión disponible. Las llamadas directas desde Replit a `api.twilio.com` también pueden ser bloqueadas por la política de red (`Policy evaluation failed`).

**Why:** La prueba real del flujo mostró que el login administrativo y el endpoint de la aplicación funcionaban, pero Twilio rechazó la autenticación; marcar el registro como enviado habría dado una señal falsa al administrador.

**How to apply:** El backend debe conservar el error de Twilio, mostrarlo en el panel y cambiar a estado enviado únicamente después de una respuesta exitosa con el identificador del mensaje. En Replit usa el conector autorizado; reserva `TWILIO_DIRECT_API=true` y las API Keys para el despliegue Docker externo, donde la red permite la API directa. La prueba reutilizable debe permanecer disponible para repetirla después de renovar la conexión o configurar un remitente SMS.

La activación de SMS es deliberadamente de dos pasos: primero se guardan las credenciales, después se ejecuta una prueba real y finalmente se activa el interruptor. Cualquier cambio en credenciales o remitente invalida la confirmación anterior.

**Why:** Permitir guardar credenciales y activar SMS en la misma operación puede dejar el interruptor activo con una configuración no verificada o bloquear el guardado completo antes de persistir los datos nuevos.

**How to apply:** El panel debe diferir la activación cuando detecte cambios de Twilio, conservar desactivado el canal hasta una prueba exitosa y presentar el canal como compartido por cotizaciones, órdenes, envíos, Sofia y reseñas.

En API directa, la combinación Account SID + API Key SID + API Key Secret es suficiente para enviar SMS; el Auth Token solo es obligatorio para validar webhooks y no debe bloquear el estado de conexión ni la prueba de envío.

**Why:** El panel guardaba correctamente una configuración basada en API Key, pero la marcaba como no configurada porque exigía además un Auth Token aunque ese campo estuviera reservado para webhooks.

**How to apply:** Calcula la disponibilidad de envío con las credenciales directas y el remitente. Expón el estado del Auth Token por separado como requisito de webhooks.

Una cuenta Twilio en modalidad Trial puede autenticar correctamente la API y aun así rechazar el envío con una restricción de cuenta; ese rechazo no debe marcar la conexión como confirmada.

**Why:** La prueba alcanzó Twilio y devolvió una respuesta explícita de que la función no está disponible para cuentas Trial.

**How to apply:** Conserva la confirmación en falso hasta recibir un SID exitoso y muestra una instrucción de actualización de cuenta cuando el proveedor devuelva una restricción Trial.