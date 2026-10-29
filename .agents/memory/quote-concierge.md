---
name: Quote concierge
description: The public quote flow is a concise single-page form with optional detail sections, preserving the existing submission contract.
---

El flujo principal de cotización debe ser una sola página: proyecto, contacto y detalles del presupuesto se completan en el mismo formulario, sin avanzar entre pantallas. La primera vista debe priorizar lo esencial y dejar los detalles opcionales cerrados; no mostrar el selector visual de Design Language ni recomendaciones de estilo. El panel administrativo de borradores no debe presentar páginas antiguas, valores predeterminados o opciones retiradas como selecciones del cliente. El contacto inicial debe ser corto: nombre, teléfono, ciudad y tipo de proyecto. El administrador llamará manualmente siempre que haya un número de teléfono; no pedir una autorización adicional para esa llamada y nunca iniciar llamadas automáticas. No mostrar en el configurador principal opciones obligatorias de instalación, entrega o recogida: el equipo confirma esa necesidad antes de preparar la propuesta y no debe tratarse como una elección del cliente. El email solo es obligatorio cuando se elige respuesta por email. La dirección exacta, el estado y el ZIP son opcionales; el ZIP se usa para estimar el área de servicio y el desplazamiento cuando se proporciona. Material, acabado, medidas y fotos son detalles opcionales; no atribuir al cliente especificaciones que no eligió. La verificación antibot aparece antes del primer envío.

**Why:** El usuario priorizó reducir fricción de cotización y confirmó que su equipo llamará manualmente a todo prospecto que proporcione un teléfono, sin una casilla adicional. También pidió quitar la selección de instalación/entrega/recogida porque lo entorpecía, reunir toda la cotización en una sola página y dejar solo la información más importante. Los borradores antiguos pueden conservar datos de una versión anterior y deben mostrarse sin implicar elecciones nuevas.

**How to apply:** Mantener el endpoint real de cotizaciones, la subida de fotos, el seguimiento analítico, la localización EN/ES y la pantalla de éxito al cambiar la presentación visual. No reemplazar el envío por un mockup local. Cuando no se pregunte la modalidad del servicio, dejar claro al equipo que debe confirmarla manualmente antes de cotizar.

For internal sales notifications, send only after a quote is submitted. Keep the essential contact details, selected model name and its photo, and optional customer-provided details only when present; omit empty/default fields and recommendations.

**Why:** The sales team needs an actionable request, not template placeholders or catalog fields the customer did not choose.

**How to apply:** Keep the showroom product image tied to its selected model, preserve customer-uploaded photos and notes when supplied, and do not email merely because a visitor opened or abandoned the form.