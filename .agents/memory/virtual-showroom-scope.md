---
name: Alcance del showroom virtual
description: Decisiones de producto para el showroom público de Iron Transformation.
---

El showroom debe reutilizar productos del catálogo actual y continuar por las fichas y opciones de compra o cotización existentes. Debe poder desactivarse sin reemplazar el diseño actual y permitir restaurar una versión publicada.

**Why:** el usuario eligió el catálogo existente como fuente de productos y pidió conservar una forma de volver atrás si el showroom no funciona bien.

**How to apply:** vincular hotspots a categorías o productos reales; no duplicar precios ni inventar inventario, checkout o cotizaciones dentro del showroom.

## Pantalla completa y referencia

El showroom debe ocupar la pantalla disponible bajo el navbar normal de la página y seguir la referencia del usuario: escena, colección lateral, ficha compacta y cotización directa. No convertirlo en una página editorial con introducciones largas ni crearle un navbar independiente.

**Why:** el usuario corrigió explícitamente la primera implementación porque no se parecía a sus referencias y sus visitantes llegan apurados, sin tiempo para recorridos complicados.

**How to apply:** reutilizar el navbar público real y reservar su altura; omitir footer y overlays generales para mantener el salón visible. Usar los colores de Iron Transformation. El botón de la ficha abre la cotización directamente con ese diseño y sus opciones, sin el paso “Añadir a mi selección”, conservando el proceso existente de cotizaciones.

## Cotizador centrado y vertical

Cuando está abierto, el formulario de cotización va centrado en la escena y muestra sus campos en una sola columna, con etiquetas y controles grandes. Su panel y los campos deben ser translúcidos para que el salón siga visible detrás y alrededor.

**Why:** el usuario corrigió la barra inferior y pidió explícitamente el formulario en medio, un campo debajo del otro, legible para personas mayores y sin ocultar la escena.

**How to apply:** no volver al dock inferior ni a una tarjeta en esquina. Mantener contraste suficiente para leer y escribir, sin hacer opaca toda la tarjeta ni los campos.

## Zonas visibles protegidas

Los productos exhibidos y sus pines no deben quedar tapados por formularios, controles ni barras flotantes. El cotizador y sus superficies deben ser claramente translúcidos para conservar visible la escena detrás, no solo desplazarse a otra parte. En pantallas pequeñas, el cotizador permanece contraído hasta que la persona lo abre.

**Why:** el usuario señaló explícitamente que hay zonas del salón —incluidas las barandas— que no se pueden tapar.

**How to apply:** comprobar cada overlay frente a los productos y hotspots de la escena, tanto en escritorio como en móvil. Usar fondos con transparencia visible y poco desenfoque, manteniendo contraste suficiente en campos y etiquetas. No asumir que una esquina está libre sin revisar el encuadre.

## Colecciones y referencia del salón

Doors, Gates y Railings deben alimentarse de sus catálogos específicos, no de productos generales con una categoría parecida. Una colección vacía permanece vacía. La referencia actual del salón muestra escaleras y barandales a la izquierda, no rejas de ventana.

**Why:** el usuario entregó una imagen actualizada y reiteró que quiere los pines, la colección lateral, la ficha y la selección como su referencia, conservando los colores propios.

**How to apply:** mantener la relación directa con cada catálogo administrable; no rellenar huecos con productos de otra fuente ni duplicar inventario. Conservar la escena anterior como versión restaurable al sustituirla.

## Inspección animada

El usuario quiere interacciones animadas sobre las imágenes que desplieguen detalles y acotes, además de transiciones al explorar.

**Why:** pidió explícitamente que al pasar el mouse la imagen se despiece en otros detalles.

**How to apply:** desplegar solo vistas reales disponibles y medidas introducidas o verificadas, sin presentar fotos planas como geometría 3D ni inventar especificaciones. Dar alternativa táctil y de teclado y respetar movimiento reducido.

## Geometría animada por código

La especificación del usuario pide generar geometría con React/Three.js y animar con GSAP; Blender y archivos GLB externos no son requisitos. La entrega se organiza primero con un portón piloto, después otras familias y sus parámetros administrativos.

**Why:** el usuario entregó una especificación que corrige la idea de exigir modelos externos para poder animar piezas.

**How to apply:** generar piezas identificables desde JSON validado y versionado. Las proporciones ilustrativas deben seguir marcadas como concepto pendiente de revisión; nunca convertirlas en cotas, soldaduras o especificaciones certificadas. Vincular cada generador solo con diseños compatibles, conservar fallback a fotografías, carga diferida, accesibilidad y restauración.

## Fotos de despiece

Las vistas cercanas de bisagras, vidrio, perfiles y otros componentes deben ser fotos reales agregadas desde el administrador. Si faltan, dejar la colección vacía y el editor listo para recibirlas; no fabricar ni superponer detalles sobre la foto general.

**Why:** el usuario aclaró que “despiece” significa mostrar partes reales y detalles cercanos, y entregó una referencia visual para las fotos.

**How to apply:** guardar cada foto como adjunto administrable, relacionarla con un grupo de pieza y mostrarla en su propia tarjeta, separada de la imagen del diseño.

## Verificación sin WebGL

El navegador automatizado puede no ofrecer WebGL aunque el sitio funcione. Una prueba satisfactoria del fallback SVG no valida visualmente el renderer Three.js.

**Why:** la prueba del showroom activó correctamente el fallback por falta de WebGL; no hubo una excepción del visor.

**How to apply:** comprobar que el fallback sea funcional, no un espacio vacío, y distinguir en el informe qué renderer se verificó. No afirmar que el 3D fue probado solo porque se abrió la ficha.
