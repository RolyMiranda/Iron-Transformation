---
name: Cambios de salida Orval
description: Diferencias amplias que aparecen al regenerar clientes OpenAPI con la versión actual de Orval.
---

Orval 8.38 elimina la versión del comentario generado que dejaron archivos producidos con 8.23 y también reestructura código cliente existente. Una regeneración puede tocar cientos de archivos aunque el contrato solo añada una operación.

**Why:** La versión declarada del generador avanzó antes de que se regenerara el código comprometido; parte del diff es solo encabezado, pero el cliente React Query sí puede tener cambios de ejecución, como la normalización de headers.

**How to apply:** Después de codegen, revisar por separado los archivos que solo cambian el encabezado y los módulos de cliente que alteran llamadas; validar tipos y build antes de aceptar o revertir cualquier cambio generado.