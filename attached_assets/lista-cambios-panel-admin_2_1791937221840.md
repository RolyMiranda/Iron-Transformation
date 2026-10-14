# Lista de cambios — Panel admin irontransformation.com

Fecha: 13 de octubre de 2026
Objetivo: que la secretaria pueda usar el panel sin perderse. Menos ruido, más claridad.

---

## 1. Navegación (lo más urgente)

- [ ] Unificar las dos filas de pestañas en una sola: **Hoy · Cotizaciones · Visitas · Órdenes · Clientes**
- [ ] Mover todo lo técnico (APIs, Conexiones, Mantenimiento, Copias de seguridad, Instalar app, Configurador de marca) a un menú **"Ajustes"** separado, fuera de la vista diaria
- [ ] Los catálogos (puertas, portones, cercas, barandales, ornamentos) agruparlos bajo un solo menú **"Catálogos"** en vez de listarlos uno por uno

## 2. Dashboard — vista "Hoy" primero

- [ ] Agregar una sección **"Pendientes de hoy"** al tope del dashboard, bien visible: cotizaciones por revisar, visitas del día, seguimientos vencidos
- [ ] **Llamadas y cotizaciones del día MUY visibles**: tarjetas grandes al tope con el conteo del día y acceso directo al detalle — es lo primero que debe ver quien abra el panel
- [ ] **Llamadas perdidas**: sección dedicada con el número de teléfono visible y botón para llamar/devolver directamente — cada llamada perdida es un lead potencial
- [ ] **Cotizaciones recientes**: lista con filtros por fecha, estado y origen, para analizar qué está entrando y qué se está quedando sin atender
- [ ] Los números generales (totales de clientes, órdenes, etc.) pasarlos abajo, más pequeños — son referencia, no acción
- [ ] El banner de cotizaciones pendientes está bien, mantenerlo

## 2b. Resumen de leads de Google Ads (nuevo módulo)

- [ ] Agregar un módulo **"Leads de Google Ads"** en el dashboard con resumen por campaña: cuántos leads entraron hoy, esta semana y este mes, por cada campaña activa
- [ ] Cada lead debe mostrar: nombre, **teléfono a mano (clic para llamar)**, email, fecha/hora, campaña de origen
- [ ] Permitir **guardar/marcar leads** (ej. "contactado", "cotizado", "descartado") para llevar control de seguimiento
- [ ] Vista de tendencia simple: gráfica o tabla de leads por día para ver cómo se mueve la captación
- [ ] **Actualización diaria automática por Mía**: Mía tiene acceso a la cuenta de Google Ads y puede extraer los leads nuevos cada día para mantener este módulo al día sin trabajo manual

## 3. Idioma

- [ ] Traducir todos los estados al español: "installed" → Instalada, "in fabrication" → En fabricación, "deposit paid" → Depósito pagado, "measurement scheduled" → Medición programada, "quoted" → Cotizada
- [ ] Revisar que no quede ningún texto en inglés en la interfaz

## 4. Limpieza de datos

- [ ] Quitar o archivar las órdenes de prueba con fechas viejas (ej. julio 2026) que aparecen como "próximas"
- [ ] Las órdenes con estado "instalada" no deben aparecer en listas de órdenes activas
- [ ] Revisar las **100 llamadas sin revisar**: si son de prueba, limpiarlas; si son reales, es urgente atenderlas — no pueden quedar ahí acumulándose

## 5. Seguridad (antes de producción real)

- [ ] Evaluar cambiar el acceso con usuario en blanco + contraseña maestra por cuentas individuales (aunque sea un solo usuario "secretaria" con su propia clave)
- [ ] Considerar autenticación en dos pasos cuando el sitio esté en uso real con datos de clientes

## 6. Detalles de UX

- [ ] Agregar una guía corta de cómo activar las notificaciones del navegador (el aviso "AVISOS BLOQUEADOS" aparece sin explicación)
- [ ] Verificar que cada ficha de cliente tenga el enlace a Google Maps funcionando

---

*Prioridad sugerida: puntos 1, 2, 2b y 4 primero — son los que más afectan el uso diario. El módulo de Google Ads (2b) lo alimenta Mía a diario con los leads nuevos de todas las campañas.*
