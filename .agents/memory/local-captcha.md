---
name: Captcha local
description: Protección anti-bot del sitio sin proveedores externos.
---

El sitio debe usar un captcha propio alojado en la API, no Cloudflare Turnstile ni otra API externa. El desafío se firma con el secreto de sesión, expira y no puede reutilizarse.

**Why:** El propietario pidió evitar dependencias y credenciales de servicios externos para la protección anti-bot.

**How to apply:** Mantener la verificación en servidor, con rate limiting y validación fail-closed si falta el secreto; no volver a introducir un widget externo.