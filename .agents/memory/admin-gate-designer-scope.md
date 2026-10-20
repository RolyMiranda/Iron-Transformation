---
name: Alcance del diseñador CAD administrativo
description: El diseñador de portones debe evolucionar siguiendo la guía de producto completa dentro de /admin.
---

El diseñador se desarrolla como una herramienta de fabricación por fases, no como una maqueta aislada. Debe seguir la guía adjunta de diseño paramétrico, permanecer dentro de `/admin` y limitarse al administrador general. La IA es parte central del producto: interpreta instrucciones en lenguaje natural y propone cambios al modelo validado; el motor determinista genera el dibujo. No presentar una herramienta manual simple como el diseñador de IA solicitado ni una primera versión reducida como si cubriera toda la guía.

**Why:** El usuario aclaró explícitamente que el producto pedido es un diseñador de portones con IA, conforme a la guía completa, no solo un configurador geométrico básico.

**How to apply:** Dar soporte explícito a portones dobles y arqueados, puertas, cercas y barandales/pasamanos. Mantener geometría y listas de corte deterministas y editables; separar los alcances implementados de los pendientes; mantener autenticación de administrador general en el servidor para los datos guardados y exportaciones privadas.

El significado de las instrucciones visuales debe conservarse de forma explícita: decoración redonda dentro del panel, círculos entre barrotes y arcos superiores son características diferentes. No intercambiar su ubicación al interpretar prompts.

**Why:** El usuario señaló que el diseñador debe seguir la ubicación que describe, en vez de tratar “adentro”, “entre los piques” y “arcos superiores” como equivalentes.

**How to apply:** Representar cada característica como un campo distinto del modelo validado y generar su geometría por separado; si la ubicación no se indica, aplicar solo una regla predeterminada claramente definida.

El usuario quiere que el diseñador profesional use planos y diseños modernos públicos de Internet como referencias, permita importar todos los formatos disponibles y entregue plano 2D, modelo 3D editable y lista de corte.

**Why:** Es el alcance que el usuario confirmó para convertir el prototipo paramétrico en una herramienta profesional de diseño.

**How to apply:** No afirmar que el diseñador ya aprende de fuentes externas hasta agregar importación de planos y búsqueda web con fuentes visibles; mantener la validación estructural certificada fuera del alcance de la IA.
