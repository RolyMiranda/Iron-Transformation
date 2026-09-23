---
name: Eventos del proveedor de Lead Radar
description: Regla para actualizar entregas y rebotes de Lead Radar desde eventos firmados del proveedor.
---

Resend puede actualizar entregas, rebotes y quejas mediante webhooks firmados; las respuestas de Lead Radar siguen siendo manuales hasta conectar un buzón de entrada real.

**Why:** El envío SMTP/API no demuestra entrega posterior ni proporciona lectura automática del buzón de respuestas.

**How to apply:** Correlacionar eventos por `providerMessageId`, deduplicarlos por el identificador del evento y bloquear nuevos envíos ante rebotes o quejas sin guardar payloads innecesarios.