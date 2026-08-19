---
name: Campañas manuales de reseñas
description: Cadencia y controles para contactos agregados manualmente después de un montaje terminado
---

Los contactos manuales de reseñas deben conservarse dentro del modelo de solicitudes existente, diferenciados de las solicitudes creadas desde órdenes. La fecha de finalización del montaje es la referencia; el primer SMS sale 24 horas después y puede haber como máximo tres recordatorios, separados 72 horas desde el SMS anterior.

**Why:** La campaña manual necesita el mismo enlace tokenizado para medir el clic de Google y aplicar los mismos controles de Twilio, consentimiento, STOP, horario silencioso y deduplicación, pero no debe cambiar la cadencia histórica de las órdenes.

**How to apply:** Reutilizar el token y la automatización existentes, identificar la campaña manual con su fuente, usar una clave de deduplicación por número de recordatorio y detenerla al hacer clic en Google, enviar feedback privado, expirar, darse de baja o perder consentimiento.