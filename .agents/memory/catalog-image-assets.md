---
name: Assets de catálogo
description: Regla para persistir imágenes de productos entregadas como archivos adjuntos.
---

Las imágenes que forman parte de una ficha pública de catálogo deben copiarse a un directorio público versionado del artefacto y el producto debe guardar las URLs públicas resultantes. No se deben guardar rutas de `attached_assets` en la base de datos porque ese directorio representa la entrada temporal de una conversación, no el runtime publicado.

**Why:** Una ruta de archivo adjunto puede existir durante el trabajo del agente y aun así no estar disponible en el servidor web o en una publicación posterior.

**How to apply:** Para imágenes de catálogo entregadas por el usuario, conservar solo las vistas que representan el producto; copiar los archivos a `public/images/...`, guardar esas URLs en `image_urls` y verificar que el artefacto las sirva. Un número en el nombre del archivo no prueba que sea otro diseño: comparar la imagen principal con las láminas de detalle y agrupar las que muestran la misma pieza en una sola ficha.

Los portones del catálogo se fabrican en aluminio. Las fichas nuevas y las importadas deben mostrar y persistir `Aluminum`/`Aluminio`, aunque una imagen o texto heredado diga steel, iron, acero o hierro.

**Why:** La especificación comercial del producto establece aluminio como material real; conservar etiquetas heredadas contradice la información de fabricación que debe ver el cliente.

**How to apply:** Normalizar el material al guardar y al presentar la ficha; también normalizar los textos técnicos generados por IA antes de persistirlos.