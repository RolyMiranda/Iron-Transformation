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

El usuario confirmó que el secreto compartido `DATABASE_URL` es la conexión que la app siempre ha usado y que no lo ha cambiado. No sugerir eliminarlo ni modificarlo sin autorización explícita.

**How to apply:** No sincronizar ni reemplazar los datos de Producción. Diagnosticar por separado la disponibilidad del endpoint y la conexión publicada, manteniendo intacto `DATABASE_URL` salvo autorización explícita.