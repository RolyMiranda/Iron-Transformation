---
name: Object Storage upload paths
description: Conversión necesaria entre objectPath devuelto por el upload y la URL que consume el frontend.
---

Los uploads de App Storage devuelven un `objectPath` como `/objects/uploads/<id>`, pero las imágenes guardadas para el frontend deben incluir el montaje `/api/storage`, quedando `/api/storage/objects/uploads/<id>`.

**Why:** La ruta pública del API sirve los objetos bajo `/api/storage/objects/*`; guardar solo el path interno produce imágenes 404 aunque el objeto exista.

**How to apply:** Al importar imágenes por script o SQL, anteponer `/api/storage` al `objectPath` antes de persistirlo en `afterImages` o `beforeImages`. No cambiar las URLs que ya lo incluyan.