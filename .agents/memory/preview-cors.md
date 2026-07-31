---
name: Preview proxy y CORS
description: Restricción de origen que aparece al probar artefactos path-routed mediante el proxy local.
---

En desarrollo, el navegador del preview puede enviar `Origin: http://127.0.0.1` aunque el dominio configurado sea el dominio dev de Replit. El backend debe permitir `http://localhost` y `http://127.0.0.1` únicamente fuera de producción, además de los dominios Replit configurados.

**Why:** Las peticiones públicas de analytics y otras rutas same-origin fallaban con 500 aunque la API y el frontend estuvieran funcionando correctamente.

**How to apply:** Mantener la allowlist explícita en producción; añadir orígenes loopback solo bajo `NODE_ENV !== "production"`.