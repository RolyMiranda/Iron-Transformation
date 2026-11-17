---
name: Registro de rutas públicas
description: Requisito de registrar nuevas rutas del frontend en Vite y en la configuración de publicación.
---

Una ruta nueva, también dentro de `/admin`, no queda completa solo al añadir su componente y su `<Route>` de React: también debe reconocerse en el middleware de rutas conocidas de Vite y tener un rewrite de producción específico o un catch-all válido.

**Why:** si falta cualquiera de esos registros, el preview puede redirigir silenciosamente la URL a Home o la publicación puede no encontrar el HTML prerenderizado aunque el router del cliente tenga la ruta.

**How to apply:** al crear una página pública, revisar la lista `STATIC_FRONTEND_PATHS`, la tabla de rewrites del artefacto y, cuando corresponda, la metadata de `seoShell` antes de verificar visualmente.

Al diagnosticar una ruta SPA publicada, comprobar por separado el `200` del documento HTML y la respuesta de la API que usa la pantalla: un token de prueba inválido puede devolver `404` en la API sin indicar que el rewrite de la página falle.

**Why:** una comprobación que solo mira el resultado final del navegador puede confundir un enlace caducado o inválido con un problema de routing del deployment.

**How to apply:** probar el dominio publicado con un token ficticio, confirmar que entrega el shell HTML y después verificar que el endpoint dinámico devuelve el error de token esperado.