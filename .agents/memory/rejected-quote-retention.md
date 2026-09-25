---
name: Retención de cotizaciones rechazadas
description: Regla de limpieza de cotizaciones rechazadas en el sistema administrativo.
---

Al marcar una cotización como rechazada desde administración, primero se pide confirmación y luego se elimina permanentemente. La confirmación advierte que también puede desaparecer el expediente de proyecto vinculado. Las cotizaciones ya rechazadas antes de este cambio no se borran al abrir la pantalla; siguen sujetas a la limpieza existente de 24 horas. Esa limpieza también queda como respaldo para rechazos hechos por otras rutas.

**Why:** El usuario cambió la regla administrativa: al rechazar una cotización quiere quitarla de inmediato, pero conservar una confirmación explícita para evitar borrados accidentales.

**How to apply:** No borres cotizaciones rechazadas existentes automáticamente al cargar el panel. Al rechazar una nueva desde el panel, confirma antes de eliminar y explica el efecto sobre expedientes vinculados; conserva el periodo de 24 horas como respaldo para estados escritos fuera de ese flujo.