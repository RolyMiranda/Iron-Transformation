---
name: Separación de portafolios
description: Regla de presentación pública para las colecciones de puertas y portones.
---

Las páginas públicas de puertas y portones son colecciones independientes. El portfolio de puertas solo incluye puertas de entrada/interiores; el de portones usa las categorías nuevas y no debe volver a mostrar fichas históricas de portones como duplicados. Las tarjetas de proyectos en sus landings deben navegar a la colección dedicada, no abrir un modal de imagen. Las tarjetas públicas deben separar la fotografía del texto con un panel sólido de alto contraste.

**Why:** Las fichas antiguas de portones pertenecían a una colección combinada y repetían contenido después de crear el portfolio dedicado de portones; el texto sobre degradados cambiaba de legibilidad según la foto y el tamaño de pantalla.

**How to apply:** Al agregar proyectos o filtros públicos, conserva las fichas nuevas bajo `/gates/portfolio` y no reincorpores los slugs históricos a `/iron-doors/portfolio`; el índice general de Projects debe incluir todos los proyectos y derivar sus filtros de los datos reales. Mantén las tarjetas del landing como enlaces al `portfolioHref` del servicio; las galerías detalladas y las imágenes viven en el portfolio. No coloques copy esencial directamente sobre fotografías sin un fondo opaco suficiente.