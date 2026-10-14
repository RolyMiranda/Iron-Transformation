---
name: Heroes administrables
description: Diferencia entre slides fallback del frontend y contenido persistido que el panel administrativo puede editar.
---

Los textos e imágenes fallback no son contenido administrable. Una respuesta exitosa con `[]` es una lista vacía intencional y no debe activar slides de respaldo; el fallback solo cubre carga pendiente o error de API.

**Why:** Una tabla `hero_slides` vacía puede coexistir con una Home visualmente llena por los valores fallback, haciendo que parezca que el panel perdió contenido.

**How to apply:** Sembrar defaults persistidos solo durante la inicialización de una instalación nueva. En el frontend, distinguir `undefined`/error de un arreglo vacío para que borrar todos los slides se refleje en Home. Las diapositivas pueden usar imagen o video; una imagen rota por temporizador y un video debe avanzar desde su evento de finalización.

Los videos del hero se administran como media de una diapositiva, con formatos MP4, WebM o MOV y límite de 100 MB. El texto bilingüe y el orden siguen perteneciendo a la diapositiva.

**Why:** El usuario quiere usar el hero para mostrar trabajo en movimiento sin cortar un video a mitad; la duración del video debe controlar el avance del carrusel.

**How to apply:** Mantener el temporizador solo para imágenes, usar autoplay silencioso con `playsInline` para videos y avanzar al siguiente slide únicamente cuando el video emita `ended`.