---
name: Posicionamiento del banner de cookies
description: Restricción de layout para banners de consentimiento fijos en la capa pública.
---

Los banners fijos de consentimiento deben usar offsets físicos (`left`/`right`) y un ancho máximo centrado; no combinar un `inset-x` lógico con transforms horizontales responsive. En layouts públicos de una sola columna, desde `lg` conviene convertirlo en una tarjeta lateral compacta para no cubrir formularios de conversión; sus acciones deben apilarse si dos botones en fila cortan el texto.

**Why:** En este stack, esa combinación puede dejar el banner desplazado parcialmente fuera de la pantalla en desktop aunque las clases responsive parezcan correctas. Además, un banner ancho al fondo puede cubrir el captcha o CTA de una cotización rápida antes de que el visitante pueda aceptar o rechazar cookies.

**How to apply:** Mantener la animación desktop sin cambiar el eje horizontal y reservar la transformación horizontal para casos donde el elemento no use offsets laterales simultáneos. Verificar al menos el ancho `1024px` con el aviso visible y comprobar que ningún botón o etiqueta queda debajo del banner.