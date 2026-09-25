---
name: Área de servicio de cotizaciones
description: Regla comercial para clasificar solicitudes locales y calcular desplazamiento.
---

La lista de zonas aprobadas delimita el contenido y las landing pages locales; no debe bloquear el acceso público ni las solicitudes de cotización. El formulario puede requerir un ZIP válido para estimar desplazamiento, pero cualquier ZIP con formato válido puede continuar y enviarse. Los payloads API históricos sin ZIP siguen siendo compatibles.

La clasificación local o extendida es independiente de esa lista: usa un radio de 40 millas en línea recta desde el ZIP configurado del taller. La distancia por carretera, el tiempo y las visitas son datos operativos; cualquier cargo aplicable se confirma en la propuesta final.

**Why:** El 25 de septiembre de 2026, la persona usuaria aclaró que las zonas entregadas sirven para redactar landings locales y no para rechazar solicitudes de clientes fuera de ellas.

**How to apply:** Usa la lista compartida para el copy y la selección de páginas de ciudades, no en guardas del formulario o API de cotizaciones. Conserva la validación de formato del ZIP y los cálculos locales/extendidos de distancia, sin mensajes que rechacen cotizaciones por ubicación.