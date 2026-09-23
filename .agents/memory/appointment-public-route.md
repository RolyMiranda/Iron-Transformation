---
name: Ruta pública de agenda
description: Reglas duraderas para la pantalla privada de reserva y sus estados de error y confirmación.
---

La ruta privada de agenda debe funcionar como una superficie independiente. `/book` y `/schedule/:token` no deben mostrar navegación, cookie consent, llamadas proactivas ni el loader global del sitio. Si falta el `token`, la pantalla debe explicar claramente que el enlace está incompleto; nunca debe quedar solo un aviso pequeño sobre una página vacía.

**Why:** Un enlace abierto sin el parámetro privado se veía como una pantalla en blanco porque el estado de error era mínimo y los overlays generales cubrían la superficie. Además, un token de producción puede no existir en la base de desarrollo, así que una prueba local no valida por sí sola una confirmación real.

**How to apply:** Mantener estados visuales completos para enlace ausente, enlace inválido, reserva usada y confirmación. Para pruebas de extremo a extremo, usar un enlace nuevo en el entorno publicado; no reutilizar tokens de producción en desarrollo.