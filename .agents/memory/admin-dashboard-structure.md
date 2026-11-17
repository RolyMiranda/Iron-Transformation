---
name: Organización del dashboard administrativo
description: Preferencia de la usuaria para reducir la saturación visual del dashboard de administración.
---

Organizar el dashboard administrativo en secciones claras y reducir la cantidad de controles que compiten visualmente al mismo tiempo.
El panel está dirigido a que la secretaria pueda completar tareas diarias sin perderse; priorizar navegación diaria simple, estados en español y acciones pendientes sobre métricas de referencia.

La usuaria también pidió resumir la información en tarjetas con badges de notificación para evitar la aglomeración, y rechazó apilar paneles de ancho completo en móvil.
El alcance de esta preferencia es todo el Dashboard, no solo la bandeja de llamadas.
La usuaria quiere reestructurar todas las vistas móviles del panel `/admin` según sus referencias, adaptadas con los colores y datos de Iron Transformation; no basta con cambiar el dashboard. Siempre debe existir un regreso visible al inicio del panel.
El alcance de este rediseño es el panel de administración; no cambiar el sitio público.
El contenido del panel debe verse completo al cargar: no usar animaciones de entrada de página ni de aparición al hacer scroll. Las transiciones de acciones deben ser breves y desactivarse con movimiento reducido; las acciones son asíncronas y los errores no deben borrar lo escrito.
En la bandeja de llamadas, separar claramente quién llamó, qué pidió y cuál es el siguiente paso; no inferir el nombre desde frases conversacionales.

**Why:** La usuaria indicó que la pantalla actual concentra demasiada información, resulta agobiante y no parece un dashboard profesional; el 13 de octubre de 2026 compartió una lista cuyo objetivo es que la secretaria use el panel sin perderse, con menos ruido y más claridad.

**How to apply:** Al modificar `/admin`, priorizar tarjetas de resumen, badges claros y jerarquía fácil de recorrer sin quitar funciones. Aplicar los cambios de navegación y marco visual en el layout compartido, mantener el sistema de diseño Iron, y dejar disponible un enlace explícito a `/admin` en todas las subsecciones. Limitar este trabajo al panel; no cambiar el sitio público.
