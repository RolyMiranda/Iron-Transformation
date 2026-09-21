---
name: Modelos Gemini directos
description: Diferencia entre los modelos disponibles mediante una clave directa de Google y los publicados para integraciones administradas.
---

Validar el modelo Gemini con una llamada real usando la misma vía que utiliza la aplicación. No asumir que un ID publicado para integraciones administradas sigue disponible con una clave directa.

**Why:** La API directa rechazó `gemini-2.5-flash` con 404 y señaló `gemini-3.6-flash` como reemplazo; el nuevo modelo procesó correctamente una imagen con la clave configurada.

**How to apply:** Después de cambiar modelos o SDK, hacer una solicitud mínima de análisis multimodal sin registrar la clave ni la respuesta sensible. Si Google devuelve un reemplazo explícito, actualizar la ruta y volver a validar.

Las llamadas multimodales de catálogo no deben depender de `generateContent` bloqueante con un límite corto; en este entorno una generación válida puede no devolver respuesta completa antes de 45 segundos.

**Why:** El endpoint de autocompletado agotó dos veces 45 segundos sin recibir respuesta, aunque la carga de la imagen y la autenticación fueron correctas.

**How to apply:** Preferir `generateContentStream`, limitar el JSON solicitado y conservar un reintento visible que no obligue a volver a subir las imágenes.