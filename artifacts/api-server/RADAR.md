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
| Pinellas County | No habilitado | Portal localizado; falta descarga automatizable autorizada y verificada. |
| City of Clearwater | No habilitado | Reporte público localizado; falta integrar una exportación actual verificable. |
| City of St. Petersburg | No habilitado | La capa encontrada es histórica (2019–2021), no una fuente actual. |
| Polk County | No habilitado | Falta verificar una fuente oficial automatizable. |

La carga inicial consultó 1.814 permisos entre Tampa y Lakeland. Este número es una observación inicial, no un contador fijo del producto. La pantalla obtiene los contadores de PostgreSQL.

## Recolección

Se vuelve a consultar una ventana móvil de 90 días para reconciliar estados. La clave es jurisdicción + permiso. La descarga paginada de una fuente termina antes de confirmar sus datos y frescura. Un fallo no impide consultar las otras fuentes. No se afirma cobertura histórica completa ni incrementalidad de cambios anteriores a esa ventana.

El bloqueo advisory de PostgreSQL evita importaciones simultáneas entre la web y el comando independiente. Una ejecución interrumpida se marca al recuperarse; repetirla no duplica permisos ni elimina la revisión manual o los vínculos de empresas.

Solo se solicitan campos permitidos explícitamente; no se guarda el JSON completo con propietarios, solicitantes o contactos personales.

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

Para operación independiente del proceso web, un programador de tareas autorizado debe ejecutar el primer comando a las 02:00 y el segundo a las 07:00, ambos en America/New_York, con la configuración del mismo entorno. Ese programador externo **no se ha desplegado ni contratado automáticamente**.

Los avisos internos utilizan el correo ya configurado hacia Sales, no destinatarios de campañas. La bandeja durable evita volver a preparar el mismo aviso. Se reintenta un máximo de tres veces con la misma clave de idempotencia. Dos ejecuciones nocturnas de fechas distintas que fallen para la misma fuente generan aviso; no se confunden dos clics manuales con dos noches. La entrega efectiva necesita un proveedor y remitente operativos. No se envían correos como parte de las pruebas de desarrollo.

## Empresas y campañas

Las fuentes habilitadas no proporcionan una relación verificable con contratistas licenciados. No se transforma automáticamente el nombre de solicitante en un contacto.

Se puede vincular una empresa con licencia, buzón comercial general, fuente HTTPS y confirmación administrativa. La licencia es la clave para evitar fusiones por nombres parecidos. Esto es una revisión humana; **no es una verificación automática de DBPR**.

Transferir al CRM reutiliza el contacto por email y conserva su consentimiento y sus bajas. No suscribe un prospecto por el hecho de aparecer en un permiso. Los emails se muestran sin verificar.

Seleccionar empresas y crear campaña genera un único borrador con destinatarios en Marketing por correo. No envía correos ni elude la revisión humana o las exclusiones del sistema existente. Se conserva la relación campaña–empresa–obras.

## Alcance todavía pendiente

El módulo básico de consulta y gestión es utilizable, pero el documento completo no está terminado:

- Obtener y verificar las cuatro fuentes faltantes y una fuente reciente de Hillsborough.
- Enriquecimiento automático de licencias y contactos con procedencia y revisión cada 90 días.
- Verificación real de entregabilidad sin confundirla con sintaxis, DNS o aceptación por el proveedor de envío.
- Borradores individuales IA revisables con referencias verificables a las obras y aprobación de secuencias.
- Secuencias a los días 4 y 10 y tareas idempotentes de llamada.
- Reportes de clics/segmentos y atribución verificable a cotizaciones y proyectos ganados.
- Activar un programador independiente en el entorno autorizado.

Los eventos de correo existentes se reutilizan sin modificar su webhook ni generar avisos por cada apertura.
