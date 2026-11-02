---
name: Contratos de salida de visión
description: Compatibilidad de esquemas de IA y formato de respuesta al cambiar de proveedor visual.
---

Mantener pequeños y estáticos los esquemas enviados a Gemini. No codificar todos los IDs del catálogo como un enum dentro de arrays acotados y combinaciones nullable. Conservar la validación estricta de pertenencia al catálogo, máximos y confianza en el servidor.

**Why:** el análisis visual fallaba antes de examinar las fotos: Gemini administrado devolvía INVALID_ARGUMENT y Gemini directo rechazaba el esquema por producir demasiados estados. Un esquema compacto permitió analizar la imagen real y devolver varias asignaciones válidas.

**How to apply:** cuando cambien las categorías, pins o fichas, no volver a expandir las restricciones del proveedor con el catálogo completo; verificar la respuesta contra el catálogo vivo del lado del servidor.

Los proveedores alternos sin un parámetro nativo de esquema deben recibir el esquema JSON explícitamente dentro del prompt, además de las instrucciones de análisis.

**Why:** decir solamente “return JSON matching the schema” no bastaba: el proveedor alterno nunca recibía ese esquema y devolvía un formato incompatible.

**How to apply:** mantener el mismo contrato de salida en todos los proveedores y confirmar al menos una respuesta real antes de declarar operativo el análisis.
