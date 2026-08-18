---
name: Conversiones Google Ads
description: Regla para implementar snippets de conversiones de formularios sin contar visitas como leads
---

Los eventos de conversión de formularios de Google Ads deben dispararse únicamente después de que el servidor confirme un envío exitoso y después de que exista consentimiento de analítica. No deben colocarse como eventos automáticos de carga en el HTML global.

**Why:** Un snippet de conversión en el `head` o ejecutado durante el montaje de la página registra visitas y recargas como leads falsos.

**How to apply:** Mantener el disparo dentro de `trackEvent("quote_submitted")`, respetar `hasAnalyticsConsent()` y conservar el `send_to`/valor exactos entregados por Google Ads.