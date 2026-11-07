---
name: Importación masiva del showroom
description: Expectativas del usuario sobre ZIP, análisis automático, portfolios y correcciones manuales.
---

Los últimos trabajos subidos deben aparecer primero en la galería de productos y en sus portfolios, sin que los destacados antiguos los desplacen.

**Why:** el usuario pidió que los últimos trabajos que suba sean los primeros que se muestren.

**How to apply:** conservar el orden por creación descendente al combinar catálogos y trabajos; editar un trabajo antiguo no equivale a subir uno nuevo.

El usuario quiere importar un ZIP de imágenes con un CSV de propuestas de pins desde `/admin`, agrupar las imágenes de cada producto, analizar automáticamente el contenido con IA y generar títulos/descripciones EN/ES. Un producto puede corresponder a varios pins existentes. La selección manual es una corrección opcional, nunca un requisito para empezar el análisis. Los trabajos se guardan en sus portfolios y alimentan el showroom.

**Why:** el usuario ha reiterado que subir el ZIP debe iniciar el análisis y las asignaciones, no dejarlo frente a una lista de casillas para resolverlas a mano.

**How to apply:** mantener ese flujo al cambiar el importador; usar las propuestas del CSV como contexto para la IA, no como si ya fueran decisiones manuales confirmadas.

Los errores de lectura o validación deben verse junto al control de importación, con el archivo seleccionado y su tamaño.

**Why:** un rechazo cuyo mensaje estaba al final del formulario parecía una carga que no hacía nada, y las pruebas con archivos pequeños no mostraban esa experiencia.

**How to apply:** verificar la carga con archivos reales y un navegador autenticado; no declarar resuelto un caso concreto basándose únicamente en ZIPs sintéticos.

Los paquetes del usuario pueden combinar varias colecciones originales: varios `catalog.json`, CSV complementarios por imagen y por producto, inventarios de pins y tablas de relaciones. La identidad del producto y su carpeta de origen deben conservarse al combinar los índices.

**Why:** el paquete real de familias mixtas incluye iluminación junto con cercas, portones, puertas y barandales; exigir un único catálogo o CSV impedía importar todo el paquete, no solo las luces.

**How to apply:** aceptar metadatos complementarios sin duplicar productos o fotos, conservar el contexto de cada carpeta para imágenes con nombres iguales y no mezclar los portfolios de familias distintas al crear una colección faltante.

La finalización de la IA y la preparación para guardar son estados distintos; cualquier bloqueo de guardado debe indicar el campo faltante por producto, incluso si la fila está colapsada.

**Why:** el usuario encontraba todos los modelos con “IA lista” y el botón “Guardar 0”, sin explicación útil. Las categorías compuestas del catálogo pueden impedir resolver su portfolio; además, una búsqueda amplia de “lumin” confunde Aluminum con iluminación.

**How to apply:** comprobar categorías compuestas de todas las familias con pruebas y mantener una sola validación que alimente tanto el botón como los motivos visibles. No inventar datos para eludir requisitos.

El presupuesto de subidas administrativas debe admitir el tamaño máximo del lote y contar archivos, no cada fase del protocolo. Las confirmaciones mantienen su protección por token sin gastar otra autorización de subida.

**Why:** compartir un límite de 120 solicitudes entre autorización y confirmación bloqueaba el guardado tras unas 60 fotos, aunque el ZIP y la IA hubieran terminado bien.

**How to apply:** dimensionar el límite según productos por lote × fotos por producto, aislar cuotas por sesión autenticada y mantener intactos los límites públicos, de tamaño y de validación del contenido.
