---
name: Organización del dashboard administrativo
description: Preferencia de la usuaria para reducir la saturación visual del dashboard de administración.
---

Organizar el dashboard administrativo en secciones claras y reducir la cantidad de controles que compiten visualmente al mismo tiempo.

La usuaria también pidió resumir la información en tarjetas con badges de notificación para evitar la aglomeración, y rechazó apilar paneles de ancho completo en móvil.
El alcance de esta preferencia es todo el Dashboard, no solo la bandeja de llamadas.
La usuaria quiere reestructurar todas las vistas móviles del panel `/admin` según sus referencias, adaptadas con los colores y datos de Iron Transformation; no basta con cambiar el dashboard. Siempre debe existir un regreso visible al inicio del panel.
El alcance de este rediseño es el panel de administración; no cambiar el sitio público.
En la bandeja de llamadas, separar claramente quién llamó, qué pidió y cuál es el siguiente paso; no inferir el nombre desde frases conversacionales.

**Why:** La usuaria indicó que la pantalla actual concentra demasiada información, resulta agobiante y no parece un dashboard profesional; corrigió una entrega que solo había cambiado el inicio, pidió expresamente una estructura móvil coherente para todas las vistas y una ruta de regreso al inicio, y reportó que la bandeja de llamadas mezcla datos y confunde preguntas con nombres.

**How to apply:** Al modificar `/admin`, priorizar tarjetas de resumen, badges claros y jerarquía fácil de recorrer sin quitar funciones. Aplicar los cambios de navegación y marco visual en el layout compartido, mantener el sistema de diseño Iron, y dejar disponible un enlace explícito a `/admin` en todas las subsecciones. Limitar este trabajo al panel; no cambiar el sitio público.
