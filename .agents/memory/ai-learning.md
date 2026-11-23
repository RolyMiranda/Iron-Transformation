---
name: Aprendizaje revisado de Mía y del showroom
description: Define cómo incorporar correcciones humanas a Mía y al analizador visual sin entrenar el modelo con datos privados.
---

Las correcciones manuales de pines y las notas que apruebe administración son contexto recuperado para futuras respuestas; no modifican los pesos del modelo. Solo asignaciones de producto revisadas explícitamente pueden servir como ejemplos de pines. Mía mantiene notas separadas para uso público y uso exclusivo del panel.

**Why:** La IA debe aprovechar correcciones reales sin reforzar sus propias predicciones equivocadas ni filtrar información administrativa o de clientes.

**How to apply:** Mantener los ejemplos del analizador limitados a productos activos, pines disponibles y correcciones guardadas por administración. Inyectar solo notas marcadas como públicas en el chat del sitio; excluir datos de clientes y mantener las reglas de seguridad por encima del conocimiento guardado.

La voz del asistente nunca cuenta como identidad del cliente. No inferir nombres de saludos como “Mía, ¿cómo puedo ayudarte?”; usar datos de quien llama o pedir confirmación manual antes de guardar.

**Why:** Un resumen o transcripción puede mezclar las palabras de Mía con las del cliente y contaminar cotizaciones con la identidad del asistente.

**How to apply:** Limitar nombres inferidos a declaraciones identificables del cliente, priorizar el número telefónico real de la llamada y mantener editable la revisión administrativa.
