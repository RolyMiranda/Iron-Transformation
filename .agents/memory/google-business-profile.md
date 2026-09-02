---
name: Google Business Profile
description: OAuth y publicación controlada en el Perfil de Empresa de Google
---

No implementar publicaciones automáticas usando Google Maps. La automatización usa una conexión OAuth específica de Google Business Profile que permite elegir la cuenta y la ubicación administrada.

**Why:** Google Maps sirve para mapas y ubicaciones, no para publicar en un perfil comercial. Además, mientras el proyecto OAuth esté en estado Testing, Google solo permite autorizar cuentas incluidas como Test users; de lo contrario devuelve `access_denied` aunque el callback sea correcto.

**How to apply:** Mantener Google Business Profile separado de Google Ads, registrar el callback exacto de cada entorno en Google Cloud y agregar las cuentas administrativas como Test users o publicar la pantalla de consentimiento antes de probar OAuth. Registrar el resultado de cada publicación para evitar duplicados.