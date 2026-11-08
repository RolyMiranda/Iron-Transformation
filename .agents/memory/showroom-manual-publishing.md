---
name: Publicación manual del showroom
description: La cobertura incompleta de productos no debe impedir publicar escenas válidas del showroom.
---

La publicación manual puede continuar aunque algunos pines de subcategoría o filtros de estilo aún no tengan productos; esos pines aparecerán vacíos hasta que se asignen productos. Un piloto interactivo sin un producto compatible se conserva en el borrador, pero se excluye de la versión publicada. Los errores estructurales y vínculos directos a productos inactivos siguen bloqueando la publicación.

**Why:** El usuario necesita poder publicar manualmente el showroom sin esperar a terminar la clasificación de todos los productos; ocultar o rechazar toda la experiencia por pins todavía vacíos impide poner en línea el trabajo válido.

**How to apply:** Tratar la cobertura vacía como aviso en administración y dejar que la API publique. Mantener los filtros de la subcategoría para que no aparezcan productos incorrectos; no rellenar automáticamente los pins vacíos.

## Retirar trabajos durante la revisión

Los catálogos generales de familia deben incluir trabajos asignados a cualquier sala de esa familia; las subcategorías siguen restringidas a sus pines. Las correcciones manuales de familia tienen prioridad.

**Why:** el usuario tiene muchos portones, pero el catálogo general excluía los asignados solo a pines de otras salas al reutilizar el filtro del pin principal.

**How to apply:** distinguir navegación de familia de subcategoría, sin ampliar subcategorías ni recuperar trabajos explícitamente desasignados.

“Doors” significa puertas de entrada; “Pedestrian Doors” corresponde a portones peatonales y debe ser un pin separado. La asignación exclusiva a peatonales no debe alimentar automáticamente puertas de entrada.

**Why:** el usuario lo indicó explícitamente al pedir edición de pines en el showroom.

**How to apply:** distinguir ambas opciones en navegación y edición; permitir que un trabajo figure en ambas solo mediante una asignación explícita compatible.

La edición dentro del showroom usa la sesión administrativa del mismo navegador y publica exclusivamente pines y sus asignaciones, nunca el resto del borrador.

**Why:** el usuario pidió editar nombres, posiciones y trabajos desde la vista pública sin regresar a administración; publicar todo el borrador podría exponer cambios aún pendientes.

**How to apply:** exigir permisos completos en servidor, conservar los demás campos pendientes y rechazar conflictos de otras sesiones en vez de sobrescribirlos.

La validación de publicación debe reconocer los trabajos del portafolio como productos válidos del showroom, además de los catálogos comerciales, usando las escenas de la configuración que se publica.

**Why:** validar solo los catálogos rechazaba correcciones manuales con un falso error de producto inactivo para trabajos existentes del portafolio.

**How to apply:** mantener la misma población de productos en la galería y en la validación de sus vínculos. Seguir rechazando referencias a trabajos realmente eliminados o productos inactivos; no suprimir la validación para evitar el error.

Eliminar un trabajo del portafolio lo retira de todos los pines inmediatamente. Para diseños de catálogos comerciales, conservar el original inactivo en vez de borrarlo físicamente; las imágenes y los archivos no se eliminan con esta acción.

**Why:** La revisión del showroom necesita permitir retirar trabajos no deseados sin perder los originales que pueden formar parte del historial de cotizaciones u órdenes. La confirmación debe distinguir eliminar un trabajo de retirar un diseño.

**How to apply:** Limpiar también las referencias de borrador, publicación, versiones y deshacer, sin publicar otros cambios pendientes ni restaurar asignaciones al recargar.
