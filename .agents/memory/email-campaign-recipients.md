---
name: Destinatarios de campañas
description: Regla para guardar y validar la audiencia elegida en campañas de email
---

Cada campaña debe guardar una lista propia de destinatarios al crear el borrador. El envío no debe volver a sustituir esa lista por todos los contactos globales; solo puede excluir contactos que ya no estén activos o suscritos.

**Why:** Una audiencia calculada únicamente al momento de enviar causa el estado `0/0` en los borradores y permite que una modificación posterior de contactos cambie silenciosamente el alcance de una campaña.

**How to apply:** Usar las relaciones de destinatarios de la campaña para mostrar el conteo guardado y seleccionar contactos específicos; revalidar consentimiento y estado activo justo antes de llamar al proveedor de correo.