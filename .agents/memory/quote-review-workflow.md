---
name: Revisión de cotizaciones
description: Reglas duraderas para distinguir lo solicitado por el cliente del seguimiento interno y registrar revisiones.
---

Las nuevas cotizaciones deben incluir teléfono; las cotizaciones históricas pueden carecer de él, no se deben reescribir ni eliminar, y deben mostrarse como fichas incompletas. El estado procesado y el correo de revisión registran cuándo y quién revisó la solicitud. Las notas internas permanecen separadas de las notas del cliente y nunca se incluyen en el correo automáticamente.

**Why:** La información histórica tiene valor operativo y legal, pero el seguimiento futuro necesita un canal telefónico y una trazabilidad clara sin exponer instrucciones internas al cliente.

**How to apply:** Mantener la columna histórica nullable, aplicar obligatoriedad en el contrato y los formularios de creación, y conservar el flujo de revisión como una mutación administrativa explícita.