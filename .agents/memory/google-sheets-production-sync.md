---
name: Sincronización de producción con Sheets
description: Decisiones de negocio para importar y sincronizar la hoja de control de producción con los expedientes.
---

La hoja de control se integra con `project_dossiers` como fuente interna única. Cada combinación identificable de WO y cliente representa un expediente, y cada fila de fabricación se conserva como una línea asociada; no se crea un expediente por pieza. Las filas sin WO y cliente suficientes se omiten y se reportan como advertencia.

**Why:** La hoja contiene varias filas por trabajo y también filas vacías o auxiliares. Agrupar evita duplicados y conservar las líneas mantiene el detalle necesario para producción.

**How to apply:** Usar una clave estable normalizada de WO + cliente para enlazar, importar y volver a sincronizar. Mantener el polling remoto separado de las ediciones del expediente y no reemplazar silenciosamente la política de conflictos cuando ambas fuentes cambian a la vez.