---
name: SMS con TextBee
description: TextBee usa un Android con SIM propia para SMS y entrega estados mediante webhooks firmados.
---

TextBee es el proveedor elegido para SMS: el API usa una clave `x-api-key`, un dispositivo Android registrado y números E.164. Las llamadas siguen siendo manuales en Google Voice.

**Why:** El proyecto eliminó Twilio y necesitaba un canal SMS con API sin volver a acoplar llamadas, scraping ni automatización de Google Voice.

**How to apply:** Mantener TextBee como canal opcional y separado de llamadas. Verificar la firma `X-Signature`, deduplicar por `idempotencyKey` y marcar un envío como aceptado solo después de una respuesta exitosa del API; configurar el secreto y el webhook en cada entorno.