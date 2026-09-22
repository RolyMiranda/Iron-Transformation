---
name: Área de servicio de cotizaciones
description: Regla comercial para clasificar solicitudes locales y calcular desplazamiento.
---

La zona local se determina exclusivamente por un radio de 40 millas en línea recta desde el ZIP configurado del taller. La distancia por carretera, el tiempo y el cargo de desplazamiento son datos operativos separados y no deben sustituir esa clasificación.

**Why:** El negocio quiere conservar como locales todos los ZIP dentro del radio geométrico, pero seguir aceptando proyectos fuera del área con una propuesta que separe fabricación, entrega e instalación.

**How to apply:** Si la geocodificación del taller y del cliente está disponible, el radio geométrico tiene prioridad sobre cualquier lista manual de ZIP. Si falta el origen, la lista manual solo sirve como fallback de configuración. Un fallo del proveedor de rutas debe dejar la solicitud abierta y marcar los datos de carretera como pendientes.