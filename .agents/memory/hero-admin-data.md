---
name: Heroes administrables
description: Diferencia entre slides fallback del frontend y contenido persistido que el panel administrativo puede editar.
---

Los textos e imágenes de respaldo que renderiza Home cuando una consulta de heroes está vacía no son contenido administrable. Si el panel debe mostrar y editar esos heroes, deben existir filas persistidas equivalentes; conservar el fallback sigue siendo útil para instalaciones nuevas o una API temporalmente no disponible.

**Why:** Una tabla `hero_slides` vacía puede coexistir con una Home visualmente llena por los valores fallback, haciendo que parezca que el panel perdió contenido.

**How to apply:** Al convertir contenido estático del frontend en contenido administrable, sembrar los defaults únicamente cuando la tabla esté vacía y mantener el fallback como red de seguridad.