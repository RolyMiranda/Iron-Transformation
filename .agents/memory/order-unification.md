---
name: Órdenes unificadas
description: Regla operativa para tratar cotizaciones y compras de tienda como órdenes rastreables.
---

Una cotización es la solicitud y el estimado inicial; una orden es el registro operativo para seguimiento. Cada cotización debe crear una orden interna vinculada y cada orden debe tener un número visible estable, separado del ID técnico. Las órdenes de tienda siguen siendo de origen `shop` y las de proyecto de origen `project`.

**Why:** Administración necesita una sola bandeja operativa sin mezclar el flujo comercial de artículos con el de proyectos grandes, y los clientes necesitan un identificador claro que no dependa de detalles internos de la base de datos.

**How to apply:** Mantener los vínculos cotización↔orden, conservar el origen visible en administración y usar el número de orden en confirmaciones y seguimiento público.