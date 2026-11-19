---
name: Quote abandonment report
description: Privacy and interpretation rules for per-flow quote abandonment timelines.
---

Treat every report row as one anonymous quote attempt, not an identified person. A short pseudonymous flow alias is only a way to distinguish attempts. The ordered trail may contain allowlisted event names, stages, known step labels, and timestamps only.

Never return or persist contact details, form responses, notes, photos or photo counts, upload paths, raw errors, or customer-specific paths in this analytics report. Keep consent gating and historical conversion metrics separate from the abandonment trail.

A separate admin-only sales report may include submitted quotes and inactive drafts with the contact details the visitor provided, so staff can follow up manually. Keep it separate from anonymous funnel analytics, and do not include full form answers, notes, or uploaded files.

Separately from analytics, the quote configurator saves a server-side draft as soon as the visitor starts the form, including entered contact details. Put the name and a valid chosen contact method—phone or email—at the start of the quote form, not as a separate gate, question, or continue step. Require the selected channel for a submitted quote; phone is not required when email is selected. Keep public quote forms free of extra notices, SMS consent checkboxes, and automated follow-up calls; the backend must not record SMS/voice consent for these requests. Admins can still make calls manually when they decide to. Admins can view both phone and email on each draft; abandoned drafts trigger a generic alert after 30 minutes, and drafts expire after 30 days.

The business owner decides whether to manually follow up using the contact details in an abandoned draft; do not ask the owner for a second approval. The assistant must not place calls on the owner's behalf. Never link quote drafts or customers to the anonymous analytics trail with a flow ID.

**Why:** The user wants ordinary contact fields at the beginning of the quote form, accepts either phone or email as the contact method, and does not want automated follow-up calls. The owner decides whether to contact people manually. They also need a contact-inclusive PDF report for their secretary, while analytics remains anonymous.

**How to apply:** When changing quote funnel capture or reporting, place name and the selected phone-or-email field first in the normal form, validate that channel on the server, preserve anonymous per-flow grouping, and never join analytics to quote drafts or customers. Contact-inclusive reports are a distinct admin-only operational tool; limit fields to what staff need to follow up. Keep server-side draft storage, admin visibility for both phone and email, 30-minute generic alert, and 30-day expiry. Never trigger automated calls or SMS from public quote requests; do not initiate manual outreach for the owner.

La captura debe abarcar todos los formularios públicos de cotización, no solo el configurador: showroom, Home cuando esté disponible, servicios, páginas locales, productos y ornamentos. En el configurador, activar las opciones del proyecto solo después de un teléfono o correo válido, en el mismo formulario y sin pantalla ni botón de continuación adicional. Conservar temporalmente los contactos pendientes de sincronizar y reintentarlos al regresar al sitio; una solicitud enviada no debe reaparecer como abandonada.

**Why:** El usuario insistió en hacer lo necesario para capturar leads operables después de recibir borradores sin datos de contacto.

**How to apply:** No considerar resuelta la captura por corregir una sola ruta. Comprobar teléfono y correo, interrupciones de conexión, regreso al sitio y limpieza al completar. No bloquear la navegación general del catálogo ni prometer capturar datos que el visitante no escribió.

El progreso sin contacto válido no es un lead operativo: no debe aparecer en la bandeja de borradores para seguimiento, disparar avisos de abandono ni entrar al reporte de contactos. La regla también aplica al histórico, sin borrar el progreso recuperable.

**Why:** El usuario volvió a recibir borradores sin forma de contacto después de mejorar el frontend; capturar mejor no basta si el servidor sigue notificando todo el progreso.

**How to apply:** Exigir al menos un teléfono o correo válido en la selección del servidor antes de limitar resultados y volver a validarlo al notificar. Una preferencia de llamada o email, un nombre o un contacto parcial no son datos utilizables.

El objetivo prioritario es obtener contacto al empezar a cotizar, no simplemente ocultar los intentos vacíos. El configurador y la acción de cotizar un producto del showroom deben esperar confirmación del servidor de que el contacto actual quedó guardado antes de continuar. La navegación del catálogo sigue libre.

**Why:** El usuario corrigió explícitamente que quiere poder contactar a quienes comienzan a cotizar; filtrar los borradores vacíos no resuelve por sí solo ese objetivo.

**How to apply:** Pedir teléfono o email en el formulario existente y mostrar confirmación solo tras persistencia real. Mantener pendiente el producto elegido mientras se captura contacto, y desbloquear al guardar; un contacto válido solo en el navegador o un HTTP 200 sin confirmación de guardado no basta. Si cambia el contacto, confirmar el nuevo antes de continuar.

For abandonment capture, verify persistence after navigation, not just the browser's request status. A failed request may be followed by a successful automatic retry; an aborted page-exit response does not prove that the server failed to store the contact.

**Why:** Browser testing initially misidentified a recovered network failure as lost data. Scoped database checks established that immediate navigation and navigation during a pending save preserved the latest entered contact.

**How to apply:** Test both ordinary forms and embedded showroom forms. Use synthetic contacts and exact test-flow queries to confirm stored values after leaving, then remove only the test drafts. Do not claim that contact details can be recovered if the visitor never entered them.

Los administradores necesitan iniciar una cotización desde el borrador con el contacto y los detalles ya rellenados. Revisar el formulario y guardar explícitamente debe ser distinto de abrir el borrador; abrir o cancelar no debe crear registros ni enviar correos.

**Why:** El usuario quiere aprovechar los datos ya capturados sin copiar cada campo ni confundir un intento sin enviar con una cotización enviada.

**How to apply:** Mantener la acción en ambas vistas de borradores. Separar las ediciones de cada borrador de una cotización manual en blanco y no reutilizar rutas de archivos privadas del borrador como adjuntos sin verificar su autorización.