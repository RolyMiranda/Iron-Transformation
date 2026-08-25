---
name: Retención de cotizaciones rechazadas
description: Regla de limpieza de cotizaciones rechazadas en el sistema administrativo.
---

Las cotizaciones con estado rechazado se conservan durante 24 horas desde su último cambio y después se eliminan automáticamente; las cotizaciones activas no se ven afectadas.

**Why:** El negocio solicitó que las cotizaciones rechazadas no permanezcan indefinidamente en la base de datos, pero sí estén disponibles durante un día para revisión administrativa.

**How to apply:** Cualquier cambio futuro en estados de cotización debe conservar una marca de actualización fiable para que el periodo de 24 horas comience al rechazarla.