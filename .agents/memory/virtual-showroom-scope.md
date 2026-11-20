---
name: Alcance del showroom virtual
description: Decisiones de producto para el showroom público de Iron Transformation.
---

El showroom debe reutilizar productos del catálogo actual y continuar por las fichas y opciones de compra o cotización existentes. Debe poder desactivarse sin reemplazar el diseño actual y permitir restaurar una versión publicada.

**Why:** el usuario eligió el catálogo existente como fuente de productos y pidió conservar una forma de volver atrás si el showroom no funciona bien.

**How to apply:** vincular hotspots a categorías o productos reales; no duplicar precios ni inventar inventario, checkout o cotizaciones dentro del showroom.

El editor de presentación del showroom sigue limitado a ajustes de productos de catálogo existentes: no modifica el catálogo compartido ni crea productos de inventario. El flujo independiente de subida de trabajos sí crea proyectos reales en su portfolio y los vincula al pin existente elegido para que alimenten ese punto del showroom; no crea un producto genérico del catálogo.

**Why:** el usuario aclaró que los trabajos subidos deben guardarse en sus portfolios respectivos y también alimentar los showrooms.

**How to apply:** conservar el bulk assignment existente para productos de catálogo. Para trabajos nuevos, guardar copy e imágenes bilingües en portfolio, persistir la relación sala/pin publicado en el proyecto y exponerlo como tarjeta del showroom sin duplicar inventario ni crear una taxonomía separada. Si falta la colección de esa categoría, ofrecer crearla explícitamente; nunca enviar iluminación a barandales u otra colección solo porque ya exista.

En las vistas secundarias del showroom, los pines ya existentes representan subcategorías de la colección de su sala; los pines de la sala principal siguen siendo categorías generales. Usar el texto existente del pin como sugerencia de subcategoría, sin duplicar puntos ni cambiar su posición.

**Why:** el usuario aclaró que las distintas vistas ya contienen los pines que deben ser subcategorías.

**How to apply:** reconocer por defecto los pines existentes de las salas secundarias (por ejemplo, Single Gates, Double Gates, Vertical Pickets y Glass Panels) en la configuración del showroom y asignarles productos desde esos mismos pines.

La administración del showroom pertenece al panel principal del sitio bajo `/admin`; su pantalla específica es `/admin/showroom`. No usar `/iron-admin-panel/` como destino independiente para esta función.

**Why:** el usuario pidió que toda la administración del showroom permanezca dentro de `/admin`.

**How to apply:** montar y verificar cambios del showroom desde la navegación autenticada del sitio; la pantalla `/admin/showroom` debe seguir usando la experiencia de administración compartida del sitio.

## Pantalla completa y referencia

La referencia visual vigente es el ZIP de código del showroom entregado el 5 de noviembre de 2026: reproducir su composición de sala y catálogo lateral simultáneos y barra inferior de cotización, no el anterior catálogo modal oscurecido. Mantener el navbar y la tipografía originales del sitio, las animaciones por scroll entre salas y una opción explícita de ocultar y mostrar el catálogo lateral.

**Why:** el usuario pidió el espejo visual del ZIP, pero corrigió expresamente que deben conservarse el navbar, la tipografía y el recorrido animado por scroll anteriores, además del control de la barra lateral.

**How to apply:** usar el ZIP como referencia de presentación, conservando los catálogos, pines, portfolios, IA real, administración y captura de contactos existentes. No importar su catálogo de ejemplo ni su backend o chat simulado. Reutilizar el navbar público compartido, la tipografía y los componentes del sistema visual. El scroll continuo de la escena conserva las transiciones entre salas; el catálogo y el formulario no deben cambiar de sala al desplazarse. Cerrar el catálogo siempre debe dejar un control accesible para reabrirlo.

Las páginas de catálogo por categoría deben incluir todos los productos activos de esa categoría, aunque no estén asignados a un pin del showroom. El showroom es una forma alternativa de explorar, no el filtro que determina qué productos existen en el catálogo; solo los pins de subcategoría deben limitar resultados.

**Why:** el usuario necesita que estén disponibles todos los portones y los demás diseños de cada familia, con el showroom como opción y no como requisito para encontrar productos.

**How to apply:** los listados generales filtran por categoría y estado activo; las vistas de un pin o subcategoría conservan su asignación específica. Desde ambas superficies debe ser fácil pasar al catálogo o al recorrido del showroom.

## Cotizador horizontal flotante

El formulario de cotización usa la barra horizontal inferior de la referencia vigente: resumen a la izquierda, nombre, teléfono o correo, ZIP y solicitud de cotización. Los detalles adicionales permanecen desplegables y el contacto debe guardarse antes de continuar.

**Why:** el usuario pidió el formato horizontal de su referencia, con llamada directa, sin perder la vista completa de la sala.

**How to apply:** conservar la distribución del ZIP con campos legibles y controles táctiles; en móvil iniciar contraído. Obtener el teléfono del perfil público administrable y conservar el flujo real de cotización sin consentimiento adicional para llamadas manuales. No volver a introducir el texto inicial “To start, enter your phone or email. We save it so we can contact you about this project.” que el usuario pidió eliminar.

## Zonas visibles protegidas

Los productos exhibidos y sus pines no deben quedar tapados por formularios, controles ni barras flotantes. El cotizador y sus superficies deben ser claramente translúcidos para conservar visible la escena detrás, no solo desplazarse a otra parte. En pantallas pequeñas, separar el cotizador compacto y la barra de categorías; dejar que la persona contraiga el formulario.

**Why:** el usuario señaló explícitamente que hay zonas del salón —incluidas las barandas— que no se pueden tapar.

**How to apply:** comprobar cada overlay frente a productos y hotspots tanto en escritorio como en móvil. La referencia vigente separa sala, catálogo y barra inferior; mantener el selector de salas y los controles compactos accesibles según su diseño responsive. Los avisos proactivos de Mía no deben interceptar el formulario; conservar el acceso manual a su chat real. No asumir que una esquina está libre sin revisar el encuadre.

## Selector de categorías

Las flechas del selector inferior recorren categorías sin abrir el catálogo; el botón central abre la categoría activa y presenta el número real de productos disponibles.

**Why:** la persona debe poder explorar las opciones sin perder la vista completa del salón y abrir el catálogo solo cuando lo elija.

**How to apply:** mantener separada la categoría enfocada de la categoría abierta; contar solo productos activos del catálogo correspondiente.

## Colecciones y referencia del salón

Doors, Gates y Railings deben alimentarse de sus catálogos específicos, no de productos generales con una categoría parecida. Una colección vacía permanece vacía. La referencia actual del salón muestra escaleras y barandales a la izquierda, no rejas de ventana.

**Why:** el usuario entregó una imagen actualizada y reiteró que quiere los pines, la colección lateral, la ficha y la selección como su referencia, conservando los colores propios.

**How to apply:** mantener la relación directa con cada catálogo administrable; no rellenar huecos con productos de otra fuente ni duplicar inventario. Conservar la escena anterior como versión restaurable al sustituirla.

## ZIP como referencia completa del showroom

El ZIP completo define la secuencia de salas, navegación, pines, transiciones y experiencia visual del showroom. Sus productos, servidores y formularios de ejemplo no sustituyen los catálogos, la administración ni el envío de cotizaciones reales de la aplicación.

**Why:** el usuario pidió que el showroom coincidiera con el ZIP, pero también eligió alimentar puertas, portones y barandales desde sus catálogos existentes.

**How to apply:** reutilizar la experiencia y los fondos del ejemplo, enlazar los puntos a categorías reales y no importar inventario de demostración. Conservar el navbar y el cotizador reales. El movimiento panorámico y el brillo que sigue al puntero deben estar activos por defecto en escritorio; incluir controles v7 de luz, acabado, lupa, sensor activado explícitamente, gestos y atajos; respetar movimiento reducido. Mantener las salas editables desde administración y conservar una versión publicada restaurable.

## Vista previa de puertas en escena

La vista de puerta reemplaza visualmente el vano del salón con una imagen del producto real del catálogo. La posición, tamaño y producto inicial son configuraciones versionadas del showroom, no datos comerciales del producto.

**Why:** el usuario pidió elegir diseños reales desde el salón y ajustar desde administración el despiece/preview sin alterar las fotos fuente.

**How to apply:** usar solo productos activos de Doors y no modificar el fondo original. Marcar acabados y luces como simulación visual; el cotizador debe conservar las opciones reales de la ficha del producto.

## Inspección animada

El usuario quiere interacciones animadas sobre las imágenes que desplieguen detalles y acotes, además de transiciones al explorar.

**Why:** pidió explícitamente que al pasar el mouse la imagen se despiece en otros detalles.

**How to apply:** desplegar solo vistas reales disponibles y medidas introducidas o verificadas, sin presentar fotos planas como geometría 3D ni inventar especificaciones. Dar alternativa táctil y de teclado y respetar movimiento reducido.

## Geometría animada por código

La especificación del usuario pide generar geometría con React/Three.js y animar con GSAP; Blender y archivos GLB externos no son requisitos. La entrega se organiza primero con un portón piloto, después otras familias y sus parámetros administrativos.

**Why:** el usuario entregó una especificación que corrige la idea de exigir modelos externos para poder animar piezas.

**How to apply:** generar piezas identificables desde JSON validado y versionado. Las proporciones ilustrativas deben seguir marcadas como concepto pendiente de revisión; nunca convertirlas en cotas, soldaduras o especificaciones certificadas. Vincular cada generador solo con diseños compatibles, conservar fallback a fotografías, carga diferida, accesibilidad y restauración.

## Despiece y datos técnicos administrables

Las fotos de detalle siguen siendo imágenes reales agregadas desde el catálogo. El código v6 del showroom también permite una separación visual ilustrativa sobre la foto original, siempre identificada como explicación y nunca como plano o geometría certificada. Los datos técnicos del showroom se guardan por ID de producto en el borrador/versiones del showroom para que se publiquen y restauren junto con la experiencia; las medidas vacías se muestran como pendientes.

**Why:** el usuario pidió aplicar el despiece interactivo nuevo del ZIP, mantener las imágenes y los catálogos reales y poder restaurar versiones sin inventar medidas.

**How to apply:** administrar material, acabado, perfil, unidades y medidas desde el panel del showroom; mantener separadas las fotos reales de detalle y la ilustración animada. No interpretar la separación de piezas soldadas como un plano de fabricación.

## Fondos originales del ZIP

La navegación “Explore [categoría]” representa toda la familia, no un pin concreto. Las asignaciones a pines individuales no deben excluir productos de ese resumen general.

**Why:** iluminación mostraba cero aunque los productos estaban guardados y el API público los devolvía: se comparaba la identidad de un pin específico con un destino de categoría sin pin.

**How to apply:** distinguir destino general de categoría y pin/subcategoría real; conservar la pertenencia estricta para estos últimos y probar ambos con productos de portfolio asignados a múltiples pines.

Los nombres de pins deben identificarse sin mover el formulario de cotización. Cuando se solapan con los controles inferiores, elevar la etiqueta visual y conservar el punto del producto en la imagen.

**Why:** el usuario pidió resolver las etiquetas ocultas de iluminación sin cambiar la posición del formulario.

**How to apply:** revisar también pantallas de poca altura; separar etiquetas y overlays sin alterar los destinos ni las coordenadas persistidas de los pins.

Los fondos del showroom entregados dentro del ZIP deben conservarse exactamente como archivos fuente; la transición puede animar las capas, pero no editar, reexportar ni sobrescribir las fotos.

**Why:** el usuario corrigió varias veces que la foto debía verse exactamente como en el ZIP.

**How to apply:** copiar los bytes a una nueva ruta pública, comparar hashes y conservar la ruta anterior en el historial para poder restaurarla desde administración.

## Verificación sin WebGL

El navegador automatizado puede no ofrecer WebGL aunque el sitio funcione. Una prueba satisfactoria del fallback SVG no valida visualmente el renderer Three.js.

**Why:** la prueba del showroom activó correctamente el fallback por falta de WebGL; no hubo una excepción del visor.

**How to apply:** comprobar que el fallback sea funcional, no un espacio vacío, y distinguir en el informe qué renderer se verificó. No afirmar que el 3D fue probado solo porque se abrió la ficha.
