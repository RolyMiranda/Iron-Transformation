---
name: Fichas de ornamentos como productos
description: Reglas durables para convertir y sincronizar opcionalmente una ficha técnica con la tienda.
---

Una ficha técnica sigue siendo independiente hasta que un administrador activa explícitamente su venta. La conversión crea o actualiza un único producto mediante el vínculo existente o un SKU determinista derivado del código interno. Desactivar la venta conserva el vínculo y el registro comercial, pero lo retira de la tienda para poder reactivarlo sin duplicados.

**Why:** La ficha es la fuente verificada de características físicas, mientras que precio, inventario, recogida y publicación son decisiones comerciales. Separar ambos estados evita publicar por accidente, duplicar productos al reintentar o perder un registro comercial al retirarlo temporalmente.

**How to apply:** Toda sincronización futura debe conservar medidas y materiales verificados, rechazar datos físicos faltantes en vez de inventarlos y mantener la operación idempotente incluso ante reintentos o solicitudes concurrentes.