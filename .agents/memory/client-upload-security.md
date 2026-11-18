---
name: Seguridad del portal de archivos
description: Reglas para confirmar cargas temporales y mantener privados los archivos enviados por clientes.
---

Cada carga pública debe usar una autorización pendiente, aleatoria y de un solo uso creada por el servidor. La confirmación nunca acepta una ruta de almacenamiento ni metadatos elegidos por el navegador; verifica el objeto real y consume la autorización.

**Why:** Un cliente puede manipular `objectPath`, MIME, tamaño o repetir una confirmación si esos valores son la autoridad. Además, una URL directa a la ruta general de almacenamiento evita el control administrativo.

**How to apply:** Asociar la autorización al enlace, ruta, nombre saneado, MIME y tamaño esperado; volver a comprobar vigencia y revocación; validar metadatos reales; transmitir descargas desde una ruta protegida sin devolver la ruta interna.

Las fotos de cotizaciones deben verse como imágenes ampliables dentro del detalle administrativo y de sus avisos, no como texto con rutas internas.

**Why:** El usuario lo ha pedido repetidamente. Corregir solo la ventana del correo no corrige el panel lateral de la cotización; ambos son superficies diferentes.

**How to apply:** Verificar la vista exacta de la captura y usar la entrega autenticada del adjunto asociado al registro, sin abrir archivos privados al público. Conservar compatibilidad con cotizaciones históricas cuyas fotos existen solamente en las notas: no asumir que todos los registros tienen adjuntos estructurados ni exigir que el cliente vuelva a subirlos.