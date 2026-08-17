---
name: Bajas SMS globales
description: Regla de consentimiento para todos los mensajes SMS del sitio.
---

Un STOP, STOPALL, UNSUBSCRIBE, CANCEL, END o QUIT crea una baja global por número. Ningún flujo automático, seguimiento, checkout ni ciclo de vida puede reactivar esa preferencia de forma implícita; solo un nuevo checkbox explícito de consentimiento o una acción administrativa deliberada puede hacerlo.

**Why:** una preferencia por campaña permite que otra automatización siga enviando mensajes después de una baja y puede reactivar accidentalmente un número cuando el mismo cliente vuelve a usar el sitio.

**How to apply:** todo envío debe pasar por la capa común de SMS, consultar la preferencia global y registrar `opted_out` sin llamar a Twilio cuando la baja esté activa.