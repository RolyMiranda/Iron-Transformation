---
name: Separación de portafolios
description: Regla de presentación pública para colecciones de puertas, portones, escaleras y barandales.
---

Las páginas públicas de puertas, portones, escaleras y barandales son colecciones independientes. Cada portfolio dedicado debe filtrar por su propia categoría y conservar su orden explícito cuando existan registros históricos del mismo tipo. Las tarjetas de proyectos en sus landings deben navegar a la colección dedicada, no abrir un modal de imagen. Las tarjetas públicas deben separar la fotografía del texto con un panel sólido de alto contraste.

**Why:** Las fichas antiguas de portones y barandales pueden pertenecer a colecciones anteriores y mezclarse con las nuevas si el filtro depende solo de `type`; además, el texto sobre degradados cambiaba de legibilidad según la foto y el tamaño de pantalla.

**How to apply:** Al agregar proyectos o filtros públicos, conserva cada colección bajo su landing y portfolio dedicado (`/gates/portfolio`, `/iron-doors/portfolio`, `/stairs/portfolio`, `/railings/portfolio`). Las tarjetas equivalentes del Home deben enlazar a `/gates`, `/iron-doors`, `/stairs` o `/railings`, no a categorías genéricas del catálogo. Si hay registros históricos del mismo tipo, usa una lista de slugs para la colección nueva en vez de cortar los primeros resultados del API. El índice general de Projects debe incluir todos los proyectos y derivar sus filtros de los datos reales. Mantén las tarjetas del landing como enlaces al `portfolioHref` del servicio; las galerías detalladas y las imágenes viven en el portfolio. No coloques copy esencial directamente sobre fotografías sin un fondo opaco suficiente.

Las imágenes estáticas de SEO, prerender y fallbacks por ciudad también deben salir de una referencia verificada de la misma categoría: portón para Gates, cerca para Fencing y puerta para Iron Doors. No reutilices los assets genéricos de barandas como sustitutos.

**Why:** El cliente puede recibir primero el HTML prerenderizado antes de que cargue React; una colección dinámica correcta no corrige una fotografía incorrecta que ya está en ese HTML.

**How to apply:** Cuando cambie la clasificación visual del portfolio, audita también `seoShell` y los fallbacks de `CityServicePage`; valida la URL pública y el asset servido antes de publicar.