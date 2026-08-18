---
name: Permisos del conector de Resend
description: Limitaciones de lectura de dominios en la conexión gestionada de Resend
---

La conexión gestionada de Resend puede usar una API key restringida a enviar correos. Esa clave permite enviar mediante `/emails`, pero Resend responde `401 restricted_api_key` al consultar `/domains`, incluso cuando el dominio está verificado en el panel de Resend.

**Why:** El estado `unavailable` de la consulta de dominios no demuestra que el DNS esté pendiente o que el dominio no exista; demuestra que la credencial no tiene permiso de lectura.

**How to apply:** Inferir el dominio faltante desde el remitente configurado, mostrar “consulta limitada” en vez de “no configurado” y usar una prueba real de envío como confirmación operativa. Solo mostrar verificación DNS automática cuando `/domains` responda con permisos suficientes.