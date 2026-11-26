---
name: Stripe y publicación sin pagos
description: Diferencia entre pausar los pagos de la aplicación y desconectar Stripe de Replit para publicar sin alta Live.
---

Para publicar este proyecto sin Stripe, verificar y retirar también la conexión de Stripe en Replit. Pausar los cobros, impedir llamadas al proveedor o guardar borradores fuera de Stripe no elimina por sí solo el aviso «This app uses a Stripe sandbox connection» del cuadro de publicación.

**Why:** El usuario pidió dejar Stripe desactivado hasta tener los datos de la LLC y volvió a mostrar el bloqueo de publicación después de que los pagos del sitio ya estaban apagados.

**How to apply:** Consultar la documentación vigente y comprobar el estado de la integración. La ruta documentada es Integrations → Stripe → Manage → desconectar sandbox/live del proyecto. No borrar la cuenta de Stripe, productos, precios ni pedidos, ni desconectar otras integraciones. Una respuesta vacía de integraciones conectadas NO demuestra que Publishing haya retirado el bloqueo: el usuario mostró el mismo aviso después de desconectar. Comprobar también el código de ejecución y el cuadro Publishing antes de declarar que se puede publicar. Una sesión del panel administrativo del sitio no autentica el navegador en Replit.

Referencia: https://docs.replit.com/features/monetization/stripe-payments
