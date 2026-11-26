# Ornamentos: preparación sin Stripe

## Administración

Abre `/admin/wholesale`. Con Stripe pausado se muestra primero **Catálogo y precios**.

1. Crea una variante con clave de modelo, SKU y nombres EN/ES.
2. Agrega material, medidas, fotos y descripciones. Puedes subir fotos desde el mismo formulario.
3. Define el precio unitario y, si corresponde, los precios por pack o los tramos por cantidad. Los importes se guardan en centavos, no se inventan precios.
4. Guarda como borrador. Puedes editarlo después de recargar, vincular una ficha técnica o eliminarlo con confirmación. Eliminar el borrador no elimina su ficha técnica ni archivos compartidos.

Peso, tiempos de fabricación, descripciones e imágenes pueden seguir pendientes mientras sea borrador. La revisión indica qué falta. No se reserva capacidad ni se crea una orden por preparar un modelo.

Los borradores tienen control de versión: una edición desactualizada no puede sobrescribir cambios de otro administrador. Los SKU son únicos sin distinguir mayúsculas.

## Merchant Center

La pestaña **Merchant Center** permite completar marca, identificadores reales y categoría, revisar faltantes y descargar una hoja CSV de preparación que conserva precios unitarios, packs y cantidades mínimas.

Esta hoja no es un feed aprobado ni una autorización de venta. Los borradores no entran en el feed público de la tienda, no aparecen como productos comprables y no se envían automáticamente a Google. La ausencia de identificadores de fabricante es explícita; no se generan GTIN ni MPN.

El feed existente de la tienda sigue separado en `/api/merchant-center/feed.xml`. Sus reglas anteriores no se cambian para incluir borradores. La cuenta de Merchant Center, dominio publicado, imágenes, políticas, logística y posibilidad real de compra deben verificarse antes de publicar esta nueva línea.

## Pausa de pagos

El usuario pidió mantener Stripe apagado mientras completa los datos de la LLC. Se retiraron el cliente de ejecución, la inicialización, la sincronización y el webhook; una variable de entorno ya no puede reactivar los pagos.

- No se inicializan sincronización ni webhooks de Stripe.
- No se puede obtener un cliente de Stripe, crear pagos, conciliar ni solicitar reembolsos mientras dure la pausa.
- Los webhooks responden temporalmente 503, no acusan recibo de eventos que no procesaron.
- Los borradores editoriales se guardan fuera de las tablas de Stripe. No sustituyen productos/precios financieros ni se convierten automáticamente al reactivar una conexión.
- Se conservan los pedidos existentes y los flujos anteriores de proyectos y reservas de la tienda.

La pausa del código no desconecta por sí sola la integración del workspace. Si se quiere publicar sin completar el alta live de Stripe, la documentación de Replit requiere que el dueño desconecte las cuentas sandbox/live desde **Integrations → Stripe → Manage**. No usar claves ficticias ni completar datos legales inventados. La preparación del catálogo no necesita esa conexión.

Fuente: https://docs.replit.com/features/monetization/stripe-payments

## Persistencia y publicación

Los borradores se conservan en `wholesale_catalog_drafts`, declarada en Drizzle. No se añade DDL nuevo al arranque. Para PostgreSQL administrado, Publish aplica a producción el cambio de esquema de desarrollo; publicar código no copia automáticamente las filas del catálogo. No sobrescribir producción para trasladar unos pocos borradores.

## Comprobaciones

```sh
pnpm --filter @workspace/api-server run typecheck
pnpm --filter @workspace/iron-transformation run typecheck
pnpm --filter @workspace/scripts exec tsx --test \
  ../artifacts/api-server/src/lib/wholesalePreparation.test.ts \
  ../artifacts/api-server/src/lib/wholesaleRules.test.ts \
  ../artifacts/iron-transformation/tests/wholesalePreparation.test.ts
```

Las pruebas de desconexión comprueban que ni el cliente ni la sincronización puedan alcanzar al proveedor. No ejecutar pruebas de pagos contra Stripe mientras esté desconectado. La implementación anterior y sus pruebas específicas están conservadas en `docs/paused-payments/`, fuera de la publicación.
