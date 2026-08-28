---
name: Web Push y privacidad
description: Decisión de estabilidad de VAPID y límites de privacidad para avisos móviles.
---

Las claves VAPID se derivan de forma estable del secreto de sesión existente; los payloads de Web Push deben ser genéricos y nunca incluir el contenido completo de mensajes, nombres, teléfonos o emails.

**Why:** así no se añade otra credencial privada que el operador tenga que administrar, las suscripciones sobreviven reinicios normales y las pantallas bloqueadas no revelan datos sensibles.

**How to apply:** mantener estable `SESSION_SECRET` al desplegar y re-suscribir dispositivos si se rota; conservar el detalle de la actividad dentro del panel o del chat autenticado.