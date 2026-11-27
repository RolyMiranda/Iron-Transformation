---
name: Fichas de ornamentos como productos
description: Reglas durables para convertir y sincronizar opcionalmente una ficha técnica con la tienda.
---

Una ficha técnica sigue siendo independiente hasta que un administrador activa explícitamente su presencia en la tienda. Puede publicarse como “Próximamente”, sin precio ni stock y sin posibilidad de compra, o a la venta con sus datos comerciales completos. Esto aplica tanto a fichas anteriores como nuevas, nunca de forma masiva automática. La conversión crea o actualiza un único producto mediante el vínculo existente o un SKU determinista derivado del código interno. Desactivar su presencia conserva el vínculo y el registro comercial, pero lo retira de la tienda para poder reactivarlo sin duplicados. La ficha técnica debe ser el único punto de administración para el análisis IA y la preparación conectada de tienda y mayorista; guardar una parte no debe crear productos duplicados ni copiar precios entre canales.

**Why:** El usuario quiere mostrar ornamentos antes de ponerles precio o disponer de stock. Visibilidad y venta son decisiones distintas; “Próximamente” no equivale a producto agotado. Cambiar el estado actual de un producto tampoco debe bloquear pedidos históricos ya vendidos.

**How to apply:** Toda sincronización futura debe conservar medidas y materiales verificados, rechazar datos físicos faltantes en vez de inventarlos y mantener la operación idempotente incluso ante reintentos o solicitudes concurrentes. Mantén IA, ficha, producto de tienda y borrador mayorista en el mismo flujo administrativo; cada canal conserva su precio propio y la preparación no activa cobros ni publicación.