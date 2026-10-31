---
name: Disponibilidad de modelos Groq
description: Restricciones de catálogo y manejo de errores del proveedor usado por Laura.
---

Los IDs de modelos de Groq pueden devolver `404 model_not_found` aunque estén documentados en código antiguo. El chat no debe dejar que un error del proveedor o de una notificación administrativa mantenga el stream abierto: siempre debe emitir un estado final y el cliente debe quitar el indicador de escritura.

**Why:** El catálogo activo puede cambiar o limitarse por cuenta; un nombre obsoleto convirtió una respuesta normal de Laura en un indicador “…” permanente.

**How to apply:** Consultar el catálogo vigente antes de cambiar el modelo predeterminado, y mantener un cierre explícito del SSE tanto para respuestas exitosas como para errores.

Para visión del catálogo, el único modelo disponible probado con esta cuenta fue `qwen/qwen3.8-27b`; los identificadores Llama 4 publicados anteriormente devolvieron 404.

**Why:** La lista viva de modelos de Groq no incluía los modelos Llama de visión usados en implementaciones anteriores, pero Qwen aceptó imágenes base64 y devolvió JSON válido.

**How to apply:** Usar Gemini administrado por Replit como ruta principal, conservar los proveedores configurados como respaldo y no seleccionar modelos Groq de memoria sin consultar el catálogo activo.

El análisis visual masivo del catálogo debe procesarse con una sola solicitud concurrente y reintentos con espera para límites 429. Los errores de proveedor deben mostrarse como fallos de servicio, no como una clasificación con confianza 0.

**Why:** Varias láminas simultáneas superaron el límite de tokens por minuto de Groq, mientras los proveedores alternos también estaban temporalmente indisponibles; el panel confundía ese fallo operativo con una clasificación vacía.

**How to apply:** Antes de ejecutar análisis de muchos productos, limitar concurrencia y respetar backoff. Probar el proveedor siguiente ante errores o respuestas estructuradas inválidas, y distinguir “no se pudo analizar” de una clasificación de baja confianza.

El usuario eligió Gemini administrado por Replit para el análisis de imágenes del catálogo.

**Why:** Las cuotas externas configuradas se agotaron y bloquearon la clasificación del catálogo.

**How to apply:** Mantener la integración gestionada como proveedor principal para este flujo; no volver a depender exclusivamente de una clave externa.