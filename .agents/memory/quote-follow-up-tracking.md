---
name: Seguimiento de cotizaciones
description: Reglas para cronologías administrativas y alertas de seguimiento comercial.
---

El seguimiento comercial de una cotización debe vivir separado del estado de cierre o rechazo. Las notas de seguimiento son internas y no deben cambiar el ciclo de vida existente de la cotización.

La administración necesita etapas comerciales adicionales, claras y seleccionables donde se trabajan las cotizaciones; no basta con repetir los estados básicos de revisión ni con ocultar las etapas en otra sección.

En la interfaz, no asumir que “seguimiento de cotización” es un término claro. Diferenciar con texto llano la revisión de los datos y el avance del contacto, y mostrar solicitud, contacto/llamadas y próximos pasos como bloques verticales tanto en escritorio como en móvil. Los cambios internos deben guardar por API sin recargar la página; Google Voice sigue siendo manual y no se presenta como registro automático de llamadas.

**Why:** Rechazar puede activar eliminación automática, así que no debe confundirse con avances comerciales. El usuario ha reiterado que necesita más estados útiles, visibles y fáciles de usar en las cotizaciones.

**How to apply:** Mantener aceptación y rechazo separados del seguimiento comercial, y asegurar que las citas confirmadas prevalezcan sobre visitas manuales duplicadas. Al ampliar etapas, hacerlas visibles y seleccionables en el flujo principal, con nombres que indiquen cuándo usar cada una. Explicar en la propia pantalla qué es revisión y qué es el siguiente paso, mantener el apilado vertical y conservar guardados asíncronos. Minimizar datos del cliente en alertas globales.