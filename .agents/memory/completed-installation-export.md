---
name: Exportación de instalaciones completadas
description: Regla de negocio para enviar producción terminada a Google Sheets sin exponer identidad del cliente.
---

Una instalación solo se puede exportar cuando el expediente tiene `status = complete` y una fecha final válida. La fila compartida debe omitir nombre, email, teléfono, ciudad, dirección y notas del cliente.

**Why:** La hoja de producción es un recurso compartido y necesita información operativa, no datos identificables del cliente.

**How to apply:** Mantener el filtro y la proyección segura en el servidor; no confiar solo en la interfaz administrativa ni en columnas ocultas de Google Sheets.