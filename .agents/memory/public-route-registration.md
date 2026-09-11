---
name: Registro de rutas públicas
description: Requisito de registrar nuevas rutas del frontend en Vite y en la configuración de publicación.
---

Una ruta pública nueva no queda completa solo al añadir su componente y su `<Route>` de React: también debe reconocerse en el middleware de rutas conocidas de Vite y tener sus rewrites de producción cuando el artefacto genera HTML por ruta.

**Why:** si falta cualquiera de esos registros, el preview puede redirigir silenciosamente la URL a Home o la publicación puede no encontrar el HTML prerenderizado aunque el router del cliente tenga la ruta.

**How to apply:** al crear una página pública, revisar la lista `STATIC_FRONTEND_PATHS`, la tabla de rewrites del artefacto y, cuando corresponda, la metadata de `seoShell` antes de verificar visualmente.