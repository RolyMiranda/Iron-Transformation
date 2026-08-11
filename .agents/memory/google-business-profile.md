---
name: Google Business Profile publishing
description: OAuth y publicación de instalaciones terminadas en la ficha verificada existente.
---

El flujo correcto usa la autorización OAuth de la cuenta administradora para listar y seleccionar la ficha existente de Iron Transformation. Las instalaciones se publican como actualizaciones/posts de esa ficha, nunca como perfiles nuevos para domicilios de clientes.

**Why:** Google Business Profile es una ficha de área de servicio; crear fichas por domicilio o publicar direcciones privadas puede causar problemas de cumplimiento y privacidad.

**How to apply:** Mantener los tokens solo en el servidor y cifrar el refresh token con `SESSION_SECRET`. Antes de activar publicación automática, seleccionar explícitamente la ubicación devuelta por Google y usar únicamente ciudad, zona pública o dirección aprobada.