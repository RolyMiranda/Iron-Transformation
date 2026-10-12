---
name: Modelos Gemini directos
description: Diferencia entre los modelos disponibles mediante una clave directa de Google y los publicados para integraciones administradas.
---

Validar el modelo Gemini con una llamada real usando la misma vía que utiliza la aplicación. No asumir que un ID publicado para integraciones administradas sigue disponible con una clave directa.

**Why:** La API directa rechazó `gemini-2.5-flash` con 404 y señaló `gemini-3.6-flash` como reemplazo; el nuevo modelo procesó correctamente una imagen con la clave configurada.

**How to apply:** Después de cambiar modelos o SDK, hacer una solicitud mínima de análisis multimodal sin registrar la clave ni la respuesta sensible. Si Google devuelve un reemplazo explícito, actualizar la ruta y volver a validar.

Las llamadas multimodales de catálogo no deben depender de `generateContent` ni de `generateContentStream` del endpoint antiguo; en este entorno el modelo puede quedar esperando o responder 503 por alta demanda.

**Why:** El endpoint antiguo agotó el tiempo y sus modelos de respaldo respondieron 503 o 404, aunque la carga de la imagen y la autenticación fueron correctas.

**How to apply:** Usar la Interactions API con entrada de imagen base64 y respuesta JSON estructurada; conservar un reintento visible que no obligue a volver a subir las imágenes.

La clave actual de Gemini puede alcanzar un límite diario de 20 solicitudes para `gemini-3.6-flash` mediante Interactions API.

**Why:** El proveedor respondió 429 al análisis visual después de varios intentos, indicando explícitamente el límite diario.

**How to apply:** Mantener un proveedor de visión alternativo para el mismo endpoint y evitar reintentos automáticos repetidos contra Gemini cuando la respuesta sea 429.

Para síntesis de voz, usar el modelo TTS dedicado mediante la API REST directa de Google y reproducir el WAV que devuelve el servidor; la integración administrada de Gemini no genera audio y SpeechSynthesis depende de las voces instaladas en cada dispositivo.

**Why:** La salida de voz requiere un modelo y una ruta distintos de la generación de texto; depender del proveedor activo o del navegador produce voz local variable, no voz generada por Gemini.

**How to apply:** Leer la clave directa solo en el servidor, solicitar `AUDIO`, mantener la autenticación administrativa y validar el modelo con una llamada real antes de dar por confirmada la reproducción.