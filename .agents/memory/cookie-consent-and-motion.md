---
name: Consentimiento y movimiento de marca
description: La analítica opcional requiere consentimiento; el sitio usa un loader industrial y respeta reduced motion.
---

Las cookies esenciales no requieren elección, pero la analítica solo se envía cuando el visitante acepta cookies opcionales. La preferencia se guarda por un año y puede reabrirse desde el footer. El movimiento visual debe desactivarse con `prefers-reduced-motion`.

**Why:** El sitio necesita una experiencia de entrada más viva sin enviar analítica antes del consentimiento ni causar molestias a personas sensibles al movimiento.

**How to apply:** Mantener el bloqueo en `trackEvent`, no convertir el consentimiento en requisito para navegar o solicitar cotizaciones, y conservar una alternativa estática cuando `prefers-reduced-motion` esté activo.