---
name: Conversiones Google Ads
description: Regla para implementar snippets de conversiones de formularios sin contar visitas como leads
---

Los eventos de conversión de formularios de Google Ads deben dispararse únicamente después de que el servidor confirme un envío exitoso y después de que exista consentimiento de analítica. No deben colocarse como eventos automáticos de carga en el HTML global.

**Why:** Un snippet de conversión en el `head` o ejecutado durante el montaje de la página registra visitas y recargas como leads falsos.

**How to apply:** Mantener el disparo dentro de `trackEvent("quote_submitted")`, respetar `hasAnalyticsConsent()` y conservar el `send_to`/valor exactos entregados por Google Ads.

El documento de instalación entregado por el usuario sustituye las acciones antiguas de formulario por una sola acción de lead; no disparar varias acciones históricas por cada solicitud. El seguimiento de llamadas del documento corresponde a llamadas medidas por Google, no a clics en enlaces telefónicos.

**Why:** Contar múltiples acciones o un clic como llamada real inflaría las conversiones y dificultaría distinguir clientes de intención de contacto.

**How to apply:** Usar el documento de instalación vigente como referencia de las acciones. Los contactos para conversiones mejoradas deben pasar por un canal separado de la analítica general, normalizados y con SHA-256, solo tras consentimiento y aceptación del servidor; nunca incluirlos en metadatos, URLs o logs.