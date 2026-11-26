# Implementación de pagos retirada del código activo

Estas copias conservan la implementación anterior para una futura activación
explícita del dueño, cuando tenga los datos de la LLC. No se compilan, no se
ejecutan y este directorio se excluye de la publicación.

Actualmente no hay cliente Stripe de ejecución, inicialización, sincronización
ni ruta de webhook. El paquete `stripe` se conserva únicamente en
`devDependencies` para los tipos de los contratos históricos: sus imports son
`import type`, por lo que no entra en el servidor compilado. Se retiró
`stripe-replit-sync`. Los puntos de acceso financieros fallan explícitamente.

El catálogo editorial, sus fotos y sus precios siguen en la base existente.
No se borraron registros de productos, pedidos, clientes ni pagos.

Las copias no deben restaurarse de forma masiva: hay que integrar el proveedor
con el catálogo actual, revisar la recuperación de Checkout y validar el alta
real antes de ofrecer pagos. Las antiguas pruebas y el generador de fixtures
que requieren Stripe están aquí como referencia, no como pruebas disponibles
en el modo sin pagos.

La lista de Integrations y el aviso del cuadro Publishing son comprobaciones
distintas. No afirmar que la publicación está desbloqueada solo porque el
conector ya no aparece. Si el aviso persiste tras retirar la integración y el
código de ejecución, hay que revisar el estado de Publishing en Replit.
