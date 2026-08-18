---
name: Email marketing y consentimiento
description: Regla durable para prospectos, SMTP, cumplimiento y envíos comerciales del módulo de marketing.
---

Los correos corporativos encontrados en sitios públicos se consideran prospectos sin consentimiento, no suscriptores. El servidor debe excluirlos de campañas hasta que exista consentimiento explícito o una base legal revisada por la administración.

**Why:** una dirección publicada permite contacto comercial dirigido, pero no demuestra autorización para campañas masivas; además, los envíos necesitan identificación comercial y baja funcional.

**How to apply:** mantener el estado `unknown` bloqueado por defecto, exigir un proveedor verificado (Resend API o SMTP), remitente autenticado, URL pública y enlace de baja antes de procesar una campaña. La dirección postal es opcional en este flujo y solo se incluye si ya existe. Las claves de Resend deben guardarse como secretos y el dominio remitente debe estar verificado en Resend antes de la prueba.