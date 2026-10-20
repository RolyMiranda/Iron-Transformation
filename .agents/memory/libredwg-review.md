---
name: Conversión de referencias DWG
description: Precauciones al convertir referencias DWG para análisis técnico.
---

Las conversiones DWG a DXF con LibreDWG pueden omitir entidades o fallar según la versión y complejidad del archivo. El DXF resultante es una ayuda de lectura, no una fuente autoritativa de geometría.

**Why:** LibreDWG documenta cobertura parcial, y los diseños de taller deben conservar la geometría original como referencia.

**How to apply:** Mostrar una advertencia al convertir DWG y pedir comparar cualquier propuesta con el archivo original antes de fabricar.
