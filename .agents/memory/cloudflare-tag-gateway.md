---
name: DNS y Google Tag Gateway
description: Dominio de Iron Transformation, Cloudflare y reglas para habilitar el gateway de Google sin romper el sitio ni el correo.
---

El dominio de Iron Transformation tiene DNS administrado por GoDaddy y el sitio corre en Replit. El usuario eligió Cloudflare para el Google Tag Gateway.

**Why:** Cambiar los nameservers transfiere todo el DNS activo; una zona de Cloudflare debe tener una copia verificada de web, correo y verificación antes de delegar el dominio.

**How to apply:** Mantener MX, TXT, SRV y CNAME de correo como DNS-only; usar proxy solo para los hosts web. No cambiar los scripts públicos al nuevo endpoint hasta que Cloudflare esté activo y `/metrics/` responda correctamente. Google requiere una ruta única por tag independiente; revisar los IDs activos antes de prometer que una sola ruta cubre Ads y Analytics.
