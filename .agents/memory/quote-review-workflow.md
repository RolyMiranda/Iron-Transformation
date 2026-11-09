---
name: Revisión de cotizaciones
description: Reglas duraderas para distinguir lo solicitado por el cliente del seguimiento interno y registrar revisiones.
---

Las nuevas cotizaciones deben incluir teléfono o correo electrónico; las cotizaciones históricas pueden carecer de contacto, no se deben reescribir ni eliminar, y deben mostrarse como fichas incompletas. El estado procesado y el correo de revisión registran cuándo y quién revisó la solicitud. Las notas internas permanecen separadas de las notas del cliente y nunca se incluyen en el correo automáticamente.

**Why:** El usuario eligió permitir teléfono o correo. La información histórica tiene valor operativo y legal, pero el seguimiento futuro necesita un canal de contacto y una trazabilidad clara sin exponer instrucciones internas al cliente.

**How to apply:** Mantener la columna histórica nullable, exigir al menos un contacto válido en el contrato y los formularios de creación, y conservar el flujo de revisión como una mutación administrativa explícita.

Las fotos de cotizaciones deben poder revisarse dentro de la aplicación móvil instalada, con cierre y regreso a la cotización; las referencias elegidas del catálogo deben verse como imágenes y no solo como URLs.

**Why:** El usuario revisa cotizaciones desde la aplicación instalada y reportó que abrir fotos en ventanas externas le impedía regresar.

**How to apply:** Mantener las referencias visuales accesibles en la ficha y evitar navegación externa para ampliar fotografías.