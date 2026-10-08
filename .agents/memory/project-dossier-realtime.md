---
name: Actualización en vivo de expedientes
description: Reglas para sincronizar expedientes administrativos y conservar conflictos de edición.
---

Los cambios de expedientes deben notificarse entre instancias del API sin enviar datos del cliente. Al reconectar, las pantallas consultan de nuevo sus fuentes persistentes.

**Why:** Un emisor en memoria solo llega a sesiones atendidas por el mismo proceso, y sustituir el timestamp de un borrador por uno recibido en segundo plano puede ocultar una edición concurrente.

**How to apply:** Usar notificaciones compartidas de PostgreSQL y un canal SSE autenticado con payload mínimo. Mantener el timestamp que tenía el borrador al empezar a editar; si la versión remota cambia, conservar el texto local y responder con un conflicto atómico en lugar de sobrescribir.
