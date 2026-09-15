---
name: Hoja de construcción
description: Regla de fuente de verdad y filtro de aprobación para la tabla operativa de producción.
---

La hoja de construcción es una vista operativa de los expedientes aprobados y activos; no es una tabla paralela ni debe presentar cotizaciones preliminares como trabajos de producción. Los datos de construcción que se agregan desde la hoja deben vivir en el mismo expediente que alimenta la ficha individual, y los cambios hechos desde cualquiera de las dos superficies deben permanecer correlacionados.

La hoja operativa también debe incluir expedientes cotizados y en revisión para que el equipo pueda completar WO, precio, cantidad, plano, medidas y demás datos antes de la aprobación final. Sus filas son editables, tienen guardado por expediente y pueden abrirse en pantalla completa para trabajar con todas las columnas. Cuando un expediente tiene varias líneas importadas, la edición debe hacerse sobre la línea concreta; el servidor recalcula los agregados del expediente y propaga el cambio a Sheets.

**Why:** El usuario confirmó que la hoja debe alimentarse de las fichas de trabajos aprobados y que todos los datos de construcción deben mantener una relación bidireccional con la ficha.

**How to apply:** Mantener la tabla operativa para estados cotizados, en revisión, aprobados y de construcción; conservar los expedientes rechazados fuera de la tabla. Las ediciones agregadas siguen usando el PATCH del expediente y respetan `updatedAt`; las ediciones de una línea deben validar el mismo expediente antes de recalcularlo.