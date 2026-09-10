---
name: Permisos del conector de Resend
description: Limitaciones de lectura de dominios en la conexión gestionada de Resend
---

La conexión gestionada de Resend puede usar una API key restringida a enviar correos. Esa clave permite enviar mediante `/emails`, pero Resend responde `401 restricted_api_key` al consultar `/domains`, incluso cuando el dominio está verificado en el panel de Resend.

**Why:** El estado `unavailable` de la consulta de dominios no demuestra que el DNS esté pendiente o que el dominio no exista; demuestra que la credencial no tiene permiso de lectura.

**How to apply:** Inferir el dominio faltante desde el remitente configurado, mostrar “consulta limitada” en vez de “no configurado” y usar una prueba real de envío como confirmación operativa. Solo mostrar verificación DNS automática cuando `/domains` responda con permisos suficientes.

Cuando exista una clave `RESEND_API_KEY` en los Secrets del proyecto, el servidor debe usarla directamente contra la API de Resend y dejar el conector gestionado como respaldo.

**Why:** La conexión gestionada puede conservar una credencial rechazada aunque el dominio esté verificado y no ofrece un campo dentro del panel de la aplicación para reemplazarla.

**How to apply:** Mantener la clave solo en Secrets, nunca en la UI ni en la base de datos; usar `/emails` como prueba operativa y no interpretar un `401` de `/domains` como fallo de DNS.

Conectar Resend en Replit no cambia por sí solo el proveedor activo guardado por la aplicación. La configuración puede seguir seleccionando SMTP aunque la credencial de Resend esté disponible.

**Why:** Una conexión válida no se usa si `email_provider` todavía apunta a SMTP; el panel puede mostrar que Resend está conectado mientras los envíos siguen otra ruta.

**How to apply:** Al diagnosticar, comprobar por separado credencial disponible, proveedor activo, dominio/remitente y evento del mensaje. Activar Resend explícitamente y confirmar con un envío real.