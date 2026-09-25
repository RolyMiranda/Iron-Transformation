---
name: Área de servicio de cotizaciones
description: Regla comercial para clasificar solicitudes locales y calcular desplazamiento.
---

La zona local se determina por un radio de 40 millas en línea recta desde el ZIP configurado del taller. La aceptación de una cotización es una regla separada: primero se valida el ZIP contra la cobertura aprobada; después, los ZIP aceptados fuera del radio pueden cotizarse con el desplazamiento incorporado al precio final. Los ZIP fuera de la lista aprobada se rechazan.

**Why:** La cobertura comercial aprobada no coincide con un único radio local. Separar elegibilidad y clasificación de viaje permite aceptar destinos nombrados sin abrir solicitudes en cualquier punto de Florida, y mantiene el cargo de desplazamiento dentro de la propuesta.

**How to apply:** Valida primero el ZIP contra la fuente compartida de cobertura. Para ZIP aceptados, el radio geométrico clasifica la zona local; la distancia por carretera, el tiempo y las visitas son datos operativos y no sustituyen esa clasificación. Un fallo del proveedor de rutas no debe aceptar un ZIP fuera de cobertura ni calcular una tarifa fija. Los payloads legados sin ZIP siguen compatibles por ahora; el formulario público actual exige ubicación.