---
name: Scripts temporales del monorepo
description: Ubicación correcta para ejecutar scripts auxiliares que importan paquetes workspace y dependencias del artefacto.
---

Los scripts temporales que importan `@workspace/db` y dependencias como `drizzle-orm` deben ejecutarse con el directorio de trabajo del artefacto que declara esas dependencias, no desde la raíz del monorepo.

**Why:** La raíz no expone todos los paquetes runtime y no siempre tiene disponible el ejecutor TypeScript, aunque el artefacto API sí tenga el enlace workspace y sus dependencias.

**How to apply:** Para una importación de datos puntual, colocar o copiar temporalmente el script bajo el artefacto dueño, ejecutarlo con el runtime disponible allí y eliminar el archivo temporal al terminar.

Si se empaqueta un script auxiliar con esbuild, no marcar todos los paquetes como externos: puede dejar imports TypeScript de workspace sin resolver o dependencias transitivas que el artefacto no expone.

**Why:** el runtime ESM rechazó imports de directorio del paquete DB; externalizar también `pg` falló porque es dependencia del DB, no del API.

**How to apply:** empaquetar las dependencias workspace/transitivas; para salida ESM con dependencias CommonJS, proporcionar `createRequire(import.meta.url)` y dejar externo solo el adaptador nativo opcional. Borrar el bundle temporal al terminar.