---
name: Análisis y códigos de fichas técnicas
description: Límites de espera de IA y numeración estable para fichas de ornamentos.
---

El análisis visual debe terminar con un resultado o error visible dentro de un tiempo limitado; nunca puede dejar el formulario cargando indefinidamente.

**Why:** Una solicitud directa a Gemini permaneció abierta durante 300 segundos y bloqueó visualmente el formulario.

**How to apply:** Mantener límites tanto en API como en interfaz y permitir reintentar sin perder la fotografía ya subida.

Los códigos de fichas nuevas siguen únicamente el patrón `ORN-000001` y avanzan mediante una secuencia persistente; no incluyen categorías ni sufijos aleatorios y no se reutilizan al borrar registros.

**Why:** Los códigos sirven para trazabilidad de taller y deben ser previsibles, únicos y estables incluso si se elimina una ficha.

**How to apply:** La IA no propone códigos, el administrador no los edita y la API es la única autoridad que asigna el siguiente número.