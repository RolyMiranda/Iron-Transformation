---
name: Importación masiva del showroom
description: Expectativas del usuario sobre ZIP, análisis automático, portfolios y correcciones manuales.
---

El usuario quiere importar un ZIP de imágenes con un CSV de propuestas de pins desde `/admin`, agrupar las imágenes de cada producto, analizar automáticamente el contenido con IA y generar títulos/descripciones EN/ES. Un producto puede corresponder a varios pins existentes. La selección manual es una corrección opcional, nunca un requisito para empezar el análisis. Los trabajos se guardan en sus portfolios y alimentan el showroom.

**Why:** el usuario ha reiterado que subir el ZIP debe iniciar el análisis y las asignaciones, no dejarlo frente a una lista de casillas para resolverlas a mano.

**How to apply:** mantener ese flujo al cambiar el importador; usar las propuestas del CSV como contexto para la IA, no como si ya fueran decisiones manuales confirmadas.

Los errores de lectura o validación deben verse junto al control de importación, con el archivo seleccionado y su tamaño.

**Why:** un rechazo cuyo mensaje estaba al final del formulario parecía una carga que no hacía nada, y las pruebas con archivos pequeños no mostraban esa experiencia.

**How to apply:** verificar la carga con archivos reales y un navegador autenticado; no declarar resuelto un caso concreto basándose únicamente en ZIPs sintéticos.
