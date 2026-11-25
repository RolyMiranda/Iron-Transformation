# Radar de Obras — operación y cobertura

## Acceso y datos

- Pantalla: `/admin/radar`, con la autenticación administrativa existente.
- API privada: `/api/radar/*`. No existe un API público de contactos o permisos.
- Mapa: Leaflet y teselas OpenStreetMap con atribución. Sin Google Maps ni clave de mapas.
- Correo: reutiliza el proveedor configurado del sitio; no instala otro proveedor.
- Tablas `radar_*` aditivas; el sistema no reemplaza cotizaciones, contactos ni campañas.

## Cobertura verificada el 25 de noviembre de 2026

| Jurisdicción | Conector | Limitación |
| --- | --- | --- |
| City of Tampa | ArcGIS oficial, SingleFamilyPermits | Solo vivienda unifamiliar/ampliaciones; fecha de solicitud, sin valor ni contratista. |
| Hillsborough County | ArcGIS oficial, RegulatoryZoning/3 | La consulta de 90 días no devolvió permisos válidos. Existen fechas anómalas futuras que se excluyen. No representa cobertura reciente confirmada. |
| City of Lakeland | Development Tracker oficial, IMS_Projects_Permits/6 | Proyectos/permisos; fecha de solicitud. Se omite el solicitante porque puede ser propietario. |
| Pinellas County | Accela público PINELLAS, búsqueda + Export2CSV | Fecha de solicitud, no emisión. Solo autoridad del condado, no todos los municipios. Sin presupuesto ni coordenadas. |
| City of Clearwater | Reporte SSRS oficial Issued Construction Permits | Fecha de emisión; el reporte solo incluye valor de construcción mayor que $0. Se descartan todas las columnas de identidad. Sin coordenadas. |
| City of St. Petersburg | Bloqueado, no automatizado | Click2Gov presenta anti-bot. Property Appraiser ofrece RP_PERMITS actual por navegador, pero su endpoint devuelve HTTP 403 desde el servidor. Requiere exportaciones oficiales o acceso autorizado. No sustituirlo por la ciudad postal de un permiso del condado. |
| Polk County | Accela público POLKCO, búsqueda + Export2CSV | Fecha de solicitud; se excluyen borradores, búsquedas y registros de licencias. Sin presupuesto ni coordenadas. |

### Reportes públicos

Accela conserva la sesión anónima y el estado del formulario ASP.NET en memoria, envía el buscador público con el rango explícito y ejecuta su botón de exportación completo; no se limita a las diez filas visibles de la tabla. Luego descarga `Export2CSV.ashx`, la ruta que usa el JavaScript oficial de la página. Divide rangos semanales con 500 filas o más para evitar exportaciones potencialmente truncadas, verifica todas las fechas y falla si cambia el formato.

Clearwater utiliza su exportación CSV oficial de SSRS con rangos semanales, evitando que una consulta de 90 días agote el tiempo del servidor. El reporte incluye el día siguiente a medianoche: se excluye ese límite y lo recoge la siguiente ventana, sin duplicarlo ni considerar fallida toda la consulta. Las filas repetidas por propietario/contratista/solicitante se unifican por permiso. El CSV bruto nunca se guarda: solo se conservan los campos permitidos de la obra.

Cada dominio recibe como máximo una petición cada tres segundos. Ante HTTP 429 se respeta `Retry-After` (al menos 90 segundos) y se intenta una sola vez más; no se cambia de identidad, IP ni proveedor para eludir restricciones. Una descarga incompleta nunca confirma frescura ni reemplaza los registros anteriores.

Los reportes sin coordenadas aparecen en el listado, con su limitación visible. El filtro geográfico es opcional y está inicialmente desactivado para no ocultarlos. La consulta administrativa no recorta silenciosamente a 5.000 permisos; la lista renderiza bloques de 200 y permite seguir cargando.

La carga inicial consultó 1.814 permisos entre Tampa y Lakeland. Este número es una observación inicial, no un contador fijo del producto. La pantalla obtiene los contadores de PostgreSQL.

## Recolección

Se vuelve a consultar una ventana móvil de 90 días para reconciliar estados. La clave es jurisdicción + permiso. La descarga paginada de una fuente termina antes de confirmar sus datos y frescura. Un fallo no impide consultar las otras fuentes. No se afirma cobertura histórica completa ni incrementalidad de cambios anteriores a esa ventana.

El bloqueo advisory de PostgreSQL evita importaciones simultáneas entre la web y el comando independiente. Una ejecución interrumpida se marca al recuperarse; repetirla no duplica permisos ni elimina la revisión manual o los vínculos de empresas.

ArcGIS solicita únicamente los campos permitidos explícitamente. Los reportes públicos pueden incluir columnas adicionales de propietarios o contactos: se procesan de forma transitoria y se descartan antes de devolver permisos normalizados. No se guarda el CSV bruto ni el JSON completo con propietarios, solicitantes o contactos personales.

La clasificación por reglas se guarda antes de solicitar IA. Se intenta enriquecer un lote de hasta 30 registros por ejecución con el proveedor de IA existente, con salida validada y tiempo de espera limitado. Si falla, se conserva la etiqueta **reglas**, no se presenta como una clasificación IA. El administrador puede modificar el prompt y el umbral; se registra su versión.

## Programación

Mientras el servidor está activo:

- Entre las 02:00 y las 07:00 de America/New_York se intenta una ejecución nocturna diaria.
- Entre las 07:00 y las 08:00 se prepara el resumen interno.
- Se conserva el registro de ejecuciones y errores.

Comandos independientes de la web:

```sh
pnpm --filter @workspace/api-server run radar:nightly
pnpm --filter @workspace/api-server run radar:summary
```

Para una recarga manual de fuentes concretas (sin el bloqueo de ejecución nocturna ya completada del día):

```sh
cd artifacts/api-server
node build-radar.mjs
node dist/radar-nightly.mjs --manual --sources=pinellas,clearwater,polk
```

La opción de fuentes es interna del comando, no una URL arbitraria aceptada del navegador.

Para operación independiente del proceso web, un programador de tareas autorizado debe ejecutar el primer comando a las 02:00 y el segundo a las 07:00, ambos en America/New_York, con la configuración del mismo entorno. Ese programador externo **no se ha desplegado ni contratado automáticamente**.

Los avisos internos utilizan el correo ya configurado hacia Sales, no destinatarios de campañas. La bandeja durable evita volver a preparar el mismo aviso. Se reintenta un máximo de tres veces con la misma clave de idempotencia. Dos ejecuciones nocturnas de fechas distintas que fallen para la misma fuente generan aviso; no se confunden dos clics manuales con dos noches. La entrega efectiva necesita un proveedor y remitente operativos. No se envían correos como parte de las pruebas de desarrollo.

## Empresas y campañas

Las fuentes habilitadas no proporcionan una relación verificable con contratistas licenciados. No se transforma automáticamente el nombre de solicitante en un contacto.

Se puede vincular una empresa con licencia, buzón comercial general, fuente HTTPS y confirmación administrativa. La licencia es la clave para evitar fusiones por nombres parecidos. Esto es una revisión humana; **no es una verificación automática de DBPR**.

Transferir al CRM reutiliza el contacto por email y conserva su consentimiento y sus bajas. No suscribe un prospecto por el hecho de aparecer en un permiso. Los emails se muestran sin verificar.

Seleccionar empresas y crear campaña genera un único borrador con destinatarios en Marketing por correo. No envía correos ni elude la revisión humana o las exclusiones del sistema existente. Se conserva la relación campaña–empresa–obras.

## Alcance todavía pendiente

El módulo básico de consulta y gestión es utilizable, pero el documento completo no está terminado:

- Resolver el acceso autorizado o importar los reportes oficiales de St. Petersburg y obtener una fuente reciente de Hillsborough.
- Enriquecimiento automático de licencias y contactos con procedencia y revisión cada 90 días.
- Verificación real de entregabilidad sin confundirla con sintaxis, DNS o aceptación por el proveedor de envío.
- Borradores individuales IA revisables con referencias verificables a las obras y aprobación de secuencias.
- Secuencias a los días 4 y 10 y tareas idempotentes de llamada.
- Reportes de clics/segmentos y atribución verificable a cotizaciones y proyectos ganados.
- Activar un programador independiente en el entorno autorizado.

Los eventos de correo existentes se reutilizan sin modificar su webhook ni generar avisos por cada apertura.
