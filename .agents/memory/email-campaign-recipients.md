---
name: Destinatarios de campañas
description: Regla para guardar y validar la audiencia elegida en campañas de email
---

Cada campaña debe guardar una lista propia de destinatarios al crear el borrador. El envío no debe volver a sustituir esa lista por todos los contactos globales; solo puede excluir contactos que ya no estén activos o suscritos.

**Why:** Una audiencia calculada únicamente al momento de enviar causa el estado `0/0` en los borradores y permite que una modificación posterior de contactos cambie silenciosamente el alcance de una campaña.

**How to apply:** Usar las relaciones de destinatarios de la campaña para mostrar el conteo guardado y seleccionar contactos específicos; revalidar consentimiento y estado activo justo antes de llamar al proveedor de correo.

Una campaña es un grupo con nombre y muchos contactos. Importar un lote no debe crear una campaña por persona; también se pueden asignar contactos existentes a varias campañas sin duplicar su registro global.

**Why:** El usuario necesita organizar lotes completos por día o ciudad, por ejemplo “Miércoles” o “Bradenton”, antes de preparar el envío.

**How to apply:** Separar creación del grupo, importación/asignación y envío. Quitar una asignación no borra al contacto ni altera otras campañas. Organizar contactos nunca implica enviar correos ni conceder consentimiento.

Los destinatarios de campañas ya enviadas conservan su historial; los cambios de audiencia se realizan en borradores.

**Why:** Cambiar retrospectivamente un envío puede falsear el seguimiento o provocar reenvíos accidentales.

**How to apply:** Bloquear cambios de audiencia durante y después del envío; coordinar el inicio del envío con la edición del grupo para no enviar a contactos recién retirados.