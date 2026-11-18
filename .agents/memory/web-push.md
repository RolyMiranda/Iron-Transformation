---
name: Web Push y privacidad
description: Decisión de estabilidad de VAPID y límites de privacidad para avisos móviles.
---

Las claves VAPID se derivan de forma estable del secreto de sesión existente; los payloads de Web Push deben identificar la categoría (por ejemplo, llamada o cotización) sin incluir mensajes, nombres, teléfonos o emails.

Cada cotización nueva debe generar un aviso móvil independiente; no sustituir los avisos anteriores del mismo tipo.

**Why:** El usuario pidió recibir una notificación en su teléfono cada vez que llegue una cotización.

**How to apply:** Conservar la suscripción del dispositivo y el permiso del sistema; identificar cada evento de forma estable sin incluir datos del cliente en la pantalla bloqueada. Mantener accesible la activación al rediseñar la navegación administrativa.

Las preferencias de sonido y de horario tranquilo son locales al navegador y solo silencian audio. No filtrar Web Push por esas opciones mientras las suscripciones no estén asociadas a cada administrador; una preferencia global podría quitar alertas a otras personas.

**Why:** así no se añade otra credencial privada que el operador tenga que administrar, las suscripciones sobreviven reinicios normales y las pantallas bloqueadas no revelan datos sensibles.

**How to apply:** mantener estable `SESSION_SECRET` al desplegar y re-suscribir dispositivos si se rota; usar títulos y cuerpos genéricos pero distintos por categoría, y conservar el detalle de la actividad dentro del panel o del chat autenticado. Para preferencias push individuales, primero vincular suscripciones y entregas a una cuenta administrativa autorizada.