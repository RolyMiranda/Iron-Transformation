# Panel operativo

## Rutas y compatibilidad

- `/admin`: Hoy, bandeja consolidada, pendientes vencidos, borradores con contacto y resumen operativo.
- `/admin/quotes`: tabla con filtros, CSV y panel lateral. Las herramientas anteriores permanecen en `?view=classic`.
- `/admin/appointments`: semana de siete días. Configuración y herramientas anteriores en `?view=classic`.
- `/admin/workshop`: cuatro columnas de producción. Los expedientes completos continúan en `/admin/projects`.
- `/admin/customers`: conserva la gestión de clientes; los registros relacionados abren el detalle compartido.
- `/admin/analytics`: conversión a aceptación, origen y solicitudes de catorce días. Analítica anterior en `?view=classic`.
- Búsqueda y avisos convierten enlaces de cotizaciones, llamadas y visitas en paneles laterales con enlaces profundos.

Catálogos, herramientas y permisos previos permanecen disponibles. El panel público independiente `/iron-admin-panel/` no sustituye estas rutas.

## Persistencia y seguridad

La bandeja agrupa por vínculo explícito, teléfono normalizado o correo. No une contactos por nombre ni modifica las fuentes. Completar o posponer guarda una acción persistente; si cambia una fuente, el contacto vuelve a aparecer para no ocultar nuevas solicitudes.

Las acciones principales son asíncronas, revierten los cambios visuales si falla la red y permiten reintentar. Las acciones reversibles ofrecen Deshacer durante cinco segundos. No se ofrecen reversión ficticia de correos ya enviados ni de otras acciones externas.

Rechazar conserva el historial. No hay limpieza automática de rechazadas. El taller principal muestra cotizaciones aceptadas y trabajos manuales; los expedientes históricos permanecen accesibles.

El flujo público que crea una orden al recibir una cotización no se ha cambiado. La vista previa de separación de leads y órdenes, disponible en Analytics para administradores completos, no modifica registros y requiere aprobación aparte antes de aplicar cualquier migración.

## Movimiento y conexión

El contenido aparece completo al entrar. Las transiciones breves de paneles, acciones y avisos respetan movimiento reducido. La bandeja consulta novedades cada sesenta segundos.

La prueba en navegador confirmó persistencia, enlace profundo, reversión y reintento sin conexión, y Deshacer con conexión lenta. Encontró un problema de superposición del menú móvil y un borrador vacío que ocultaba notas guardadas; se corrigieron eliminando el nivel de superposición incorrecto y distinguiendo las notas pendientes de las notas persistidas. Una confirmación específica en móvil comprobó que el menú vuelve a navegar y cerrar, y que la nota guardada reaparece incluso con un borrador vacío heredado.
