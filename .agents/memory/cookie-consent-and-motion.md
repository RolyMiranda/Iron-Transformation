---
name: Consentimiento y movimiento de marca
description: La analítica opcional requiere consentimiento; el sitio usa un loader industrial y respeta reduced motion.
---

Las cookies esenciales no requieren elección, pero Google Consent Mode carga el tag con almacenamiento publicitario y analítico en `denied` hasta que el visitante acepta cookies opcionales. La preferencia se guarda por un año y puede reabrirse desde el footer; las conversiones siguen bloqueadas sin consentimiento. El movimiento visual debe desactivarse con `prefers-reduced-motion`.

**Why:** Google Ads necesita detectar el tag base aun cuando el verificador no acepta el banner; Consent Mode permite esa detección sin conceder almacenamiento, datos de usuario ni personalización antes del consentimiento.

**How to apply:** Mantener `trackEvent` bloqueado hasta aceptación, iniciar `ad_storage`, `analytics_storage`, `ad_user_data` y `ad_personalization` como `denied`, actualizarlos a `granted` solo tras aceptar, no convertir el consentimiento en requisito para navegar o solicitar cotizaciones, y conservar una alternativa estática cuando `prefers-reduced-motion` esté activo.

El aviso de cookies usa una posición `inset-x` propia en móvil; cualquier animación debe usar solo desplazamiento vertical en ese breakpoint y reservar el centrado con `translateX(-50%)` para desktop.

**Why:** Una animación de entrada compartida con desktop puede reintroducir un desplazamiento horizontal y cortar la tarjeta fuera de la pantalla en teléfonos estrechos.

**How to apply:** Separar las keyframes móviles y desktop siempre que el posicionamiento cambie entre breakpoints, y comprobar la tarjeta con un viewport de 402px.