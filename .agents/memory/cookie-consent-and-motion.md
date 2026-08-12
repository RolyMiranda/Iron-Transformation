---
name: Consentimiento y movimiento de marca
description: La analítica opcional requiere consentimiento; el sitio usa un loader industrial y respeta reduced motion.
---

Las cookies esenciales no requieren elección, pero la analítica solo se envía cuando el visitante acepta cookies opcionales. La preferencia se guarda por un año y puede reabrirse desde el footer. El movimiento visual debe desactivarse con `prefers-reduced-motion`.

**Why:** El sitio necesita una experiencia de entrada más viva sin enviar analítica antes del consentimiento ni causar molestias a personas sensibles al movimiento.

**How to apply:** Mantener el bloqueo en `trackEvent`, no convertir el consentimiento en requisito para navegar o solicitar cotizaciones, y conservar una alternativa estática cuando `prefers-reduced-motion` esté activo.

El aviso de cookies usa una posición `inset-x` propia en móvil; cualquier animación debe usar solo desplazamiento vertical en ese breakpoint y reservar el centrado con `translateX(-50%)` para desktop.

**Why:** Una animación de entrada compartida con desktop puede reintroducir un desplazamiento horizontal y cortar la tarjeta fuera de la pantalla en teléfonos estrechos.

**How to apply:** Separar las keyframes móviles y desktop siempre que el posicionamiento cambie entre breakpoints, y comprobar la tarjeta con un viewport de 402px.