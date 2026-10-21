---
name: Admin notifications and email opens
description: Durable product boundary for administrative activity and marketing email open tracking.
---

Las notificaciones administrativas deben ser persistentes, deduplicables y visibles desde una bandeja que se actualiza sin recargar; los eventos deben enlazar a la sección operativa correspondiente cuando exista una vista de detalle.

Las notificaciones de cotización se mantienen activas hoy y ayer; las anteriores se marcan como leídas y se ocultan de la bandeja, sin borrar su historial.

El aviso flotante de solicitudes cuenta solo cotizaciones con estado pendiente creadas hoy o ayer; no cambia automáticamente su estado ni su historial.

**Why:** El panel necesita conservar contexto entre sesiones y no puede depender de que el administrador vea un evento en tiempo real. Las aperturas de correo son señales de marketing, no confirmaciones fiables de lectura humana.

**How to apply:** Registrar preguntas del chat, leads, cotizaciones, SMS y resúmenes de campañas en el centro de actividad. Medir aperturas solo en destinatarios de campañas con token firmado y tratar emails transaccionales como eventos de envío separados. No dejar que cotizaciones viejas acumulen pendientes indefinidamente.