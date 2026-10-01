---
name: Seguimiento de cotizaciones
description: Reglas para cronologías administrativas y alertas de seguimiento comercial.
---

El seguimiento comercial de una cotización debe vivir separado del estado de cierre o rechazo. Las notas de seguimiento son internas y no deben cambiar el ciclo de vida existente de la cotización.

**Why:** Rechazar puede activar eliminación automática; reutilizar ese estado para llamadas, visitas o precios pendientes podría interrumpir ese comportamiento. Las alertas globales también deben minimizar datos del cliente y una cita confirmada debe prevalecer sobre una visita manual duplicada.

**How to apply:** Guardar actualizaciones fechadas por separado, deduplicar las visitas por cotización y devolver conteos sin identidad del cliente en avisos administrativos globales.