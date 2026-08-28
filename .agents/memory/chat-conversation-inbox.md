---
name: Bandeja de conversaciones
description: Reglas durables para conservar y atender los hilos del chat público de Laura.
---

Los visitantes retoman su conversación mediante un identificador público aleatorio; los IDs internos y los datos del cliente no deben formar parte de ese identificador.

**Why:** El chat necesita sobrevivir a recargas sin exponer información personal ni depender de la memoria del navegador.

**How to apply:** Mantener mensajes y conversaciones persistentes, y marcar la bandeja como pendiente cuando escribe el visitante. Las respuestas automáticas de Laura no deben borrar ese pendiente; solo una lectura administrativa o una respuesta del administrador lo limpia.