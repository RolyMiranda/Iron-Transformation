---
name: Posicionamiento del banner de cookies
description: Restricción de layout para banners de consentimiento fijos en la capa pública.
---

Los banners fijos de consentimiento deben usar offsets físicos (`left`/`right`) y un ancho máximo centrado; no combinar un `inset-x` lógico con transforms horizontales responsive.

**Why:** En este stack, esa combinación puede dejar el banner desplazado parcialmente fuera de la pantalla en desktop aunque las clases responsive parezcan correctas.

**How to apply:** Mantener la animación desktop sin cambiar el eje horizontal y reservar la transformación horizontal para casos donde el elemento no use offsets laterales simultáneos.