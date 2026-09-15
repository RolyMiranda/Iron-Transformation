---
name: Colisiones de números de expedientes
description: Regla para coexistir con expedientes históricos importados y expedientes creados automáticamente desde cotizaciones.
---

Los expedientes importados pueden tener números `PRJ-######` que coincidan con el número histórico derivado del ID de una cotización. La creación automática debe conservar el número derivado solo si está libre; si no, debe reservar un número libre consultando la tabla, y la sincronización masiva debe aislar el fallo de una cotización para no ocultar el resto de la bandeja administrativa.

**Why:** La numeración de Sheets y la de cotizaciones pueden avanzar por separado; asumir que la secuencia o el ID de cotización están libres provoca errores de inserción y convierte una sola fila problemática en un error de toda la lista.

**How to apply:** Al tocar `ensureProjectDossierForQuote`, `reserveProjectNumber` o `ensureAllProjectDossiers`, prueba una colisión con una fila importada y verifica que `GET /api/project-dossiers` siga devolviendo los demás expedientes.