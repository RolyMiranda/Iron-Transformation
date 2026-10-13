---
name: Organización del dashboard administrativo
description: Preferencia de la usuaria para reducir la saturación visual del dashboard de administración.
---

Organizar el dashboard administrativo en secciones claras y reducir la cantidad de controles que compiten visualmente al mismo tiempo.

La usuaria también pidió resumir la información en tarjetas con badges de notificación para evitar la aglomeración.
El alcance de esta preferencia es todo el Dashboard, no solo la bandeja de llamadas.
La usuaria quiere que todas las secciones de `/admin` compartan exactamente la estructura visual de sus referencias, adaptada con los colores y datos de Iron Transformation, y que siempre exista un regreso visible al inicio del panel.
El alcance de este rediseño es el panel de administración; no cambiar el sitio público.

**Why:** La usuaria indicó que la pantalla actual concentra demasiada información, resulta agobiante y no parece un dashboard profesional; también pidió expresamente una estructura uniforme para todo el panel y una ruta de regreso a su inicio.

**How to apply:** Al modificar `/admin`, priorizar tarjetas de resumen, badges claros y jerarquía fácil de recorrer sin quitar funciones. Aplicar los cambios de navegación y marco visual en el layout compartido, mantener el sistema de diseño Iron, y dejar disponible un enlace explícito a `/admin` en todas las subsecciones. Limitar este trabajo al panel; no cambiar el sitio público.
