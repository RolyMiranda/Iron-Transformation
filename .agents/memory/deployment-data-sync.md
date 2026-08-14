---
name: Sincronización de datos al publicar
description: Diferencia entre publicar el código y copiar los registros de la base de desarrollo a producción.
---

Publicar una nueva compilación no copia automáticamente los datos de desarrollo a producción. Para mover los registros actuales, Publishing debe usar explícitamente “Set up your production database with your current development data”.

**Why:** El preview puede mostrar proyectos, membresías e imágenes correctos mientras el deployment continúa leyendo una base de producción antigua, aunque la compilación publicada esté marcada como exitosa.

**How to apply:** Antes de sincronizar, revisar si producción contiene leads, órdenes u otros datos que deban conservarse. Si la base de desarrollo es la fuente completa y segura, seleccionar la sincronización durante Publish; de lo contrario, preservar los datos vivos y migrar solo mediante el flujo soportado.