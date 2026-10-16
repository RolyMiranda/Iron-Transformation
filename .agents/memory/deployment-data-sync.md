---
name: Sincronización de datos al publicar
description: Diferencia entre publicar el código y copiar los registros de la base de desarrollo a producción.
---

Publicar una nueva compilación no copia automáticamente los datos de desarrollo a producción. Para mover los registros actuales, Publishing debe usar explícitamente “Set up your production database with your current development data”.

**Why:** El preview puede mostrar proyectos, membresías e imágenes correctos mientras el deployment continúa leyendo una base de producción antigua, aunque la compilación publicada esté marcada como exitosa.

**How to apply:** Antes de sincronizar, revisar si producción contiene leads, órdenes u otros datos que deban conservarse. Si la base de desarrollo es la fuente completa y segura, seleccionar la sincronización durante Publish; de lo contrario, preservar los datos vivos y migrar solo mediante el flujo soportado.

## Base de Producción de Iron Transformation

El 16 de octubre de 2026, una captura del usuario mostró la base de Producción poblada, incluyendo 44 clientes, 4 modelos de puerta y 9 opciones. El usuario eligió conservar cualquier dato de Producción y rechazó inicializarla desde Desarrollo.

**Why:** La base de Producción contiene datos operativos; sincronizar desde Desarrollo podría sustituirlos. El fallo de publicación por endpoint deshabilitado no significa que la base esté vacía ni que el API use el mismo endpoint que muestra Database.

También existe un secreto compartido `DATABASE_URL`. La documentación de Replit advierte que puede sobrescribir el URL gestionado por plataforma; su valor no se ha leído. Esto puede explicar que el panel muestre datos mientras el API de producción recibe “endpoint disabled”.

**How to apply:** No sincronizar ni reemplazar los datos de Producción. Diagnosticar por separado la conexión usada por el API publicado y la disponibilidad del endpoint; si la app debe usar la base gestionada de Replit, resolver el override compartido sin exponer su valor.