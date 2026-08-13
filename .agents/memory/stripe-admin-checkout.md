---
name: Stripe admin checkout
description: Regla de activación y métodos visibles en el checkout de la tienda.
---

El checkout de la tienda debe permanecer desactivado hasta que un administrador active Stripe después de confirmar que las credenciales están configuradas. Cuando está activo, el servidor crea PaymentIntents únicamente con `card` y el cliente usa un campo de tarjeta directo, no métodos automáticos, bancos ni wallets.

**Why:** El selector automático puede mostrar bancos y opciones de prueba que no corresponden a la experiencia comercial, y la configuración técnica de Stripe nunca debe exponerse al comprador.

**How to apply:** Mantener el bloqueo tanto en `/api/payments/config` como en `/api/payments/create-intent`; el frontend debe mostrar solo un mensaje comercial neutro si el pago no está disponible. Una conexión Stripe puede existir en modo Sandbox/Test con `charges_enabled` o `payouts_enabled` desactivados; eso requiere completar el onboarding y la cuenta bancaria en Stripe antes de abrir el checkout.