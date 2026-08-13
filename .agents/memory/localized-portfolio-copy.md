---
name: Copy localizado del portafolio
description: Regla para mantener descripciones de proyectos en inglés y español sin romper registros antiguos.
---

Las fichas de portafolio deben editarse desde administración con campos independientes para English y Español. Los registros antiguos pueden conservarse en el campo de descripción legado como un objeto JSON `en`/`es`, y la lectura pública debe seleccionar únicamente el idioma activo.

**Why:** El formato anterior mezclaba `EN:` y `ES:` en una sola cadena y además incluía notas genéricas de colección que no describían el trabajo.

**How to apply:** No renderizar el campo legado crudo ni mostrar el bloque genérico de “Challenge”; usar solo copy factual del proyecto y permitir corregirlo desde el formulario administrativo.