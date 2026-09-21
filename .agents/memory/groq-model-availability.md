---
name: Disponibilidad de modelos Groq
description: Restricciones de catálogo y manejo de errores del proveedor usado por Laura.
---

Los IDs de modelos de Groq pueden devolver `404 model_not_found` aunque estén documentados en código antiguo. El chat no debe dejar que un error del proveedor o de una notificación administrativa mantenga el stream abierto: siempre debe emitir un estado final y el cliente debe quitar el indicador de escritura.

**Why:** El catálogo activo puede cambiar o limitarse por cuenta; un nombre obsoleto convirtió una respuesta normal de Laura en un indicador “…” permanente.

**How to apply:** Consultar el catálogo vigente antes de cambiar el modelo predeterminado, y mantener un cierre explícito del SSE tanto para respuestas exitosas como para errores.

Para visión del catálogo, el único modelo disponible probado con esta cuenta fue `qwen/qwen3.8-27b`; los identificadores Llama 4 publicados anteriormente devolvieron 404.

**Why:** La lista viva de modelos de Groq no incluía los modelos Llama de visión usados en implementaciones anteriores, pero Qwen aceptó imágenes base64 y devolvió JSON válido.

**How to apply:** Mantener Gemini como principal y usar Qwen en Groq como respaldo visual; no seleccionar modelos Groq de memoria sin consultar el catálogo activo.