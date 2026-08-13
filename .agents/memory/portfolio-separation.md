---
name: Separación de portafolios
description: Regla de presentación pública para las colecciones de puertas y portones.
---

Las páginas públicas de puertas y portones son colecciones independientes. El portfolio de puertas solo incluye puertas de entrada/interiores; el de portones usa las categorías nuevas y no debe volver a mostrar fichas históricas de portones como duplicados. Las tarjetas de proyectos en sus landings deben navegar a la colección dedicada, no abrir un modal de imagen.

**Why:** Las fichas antiguas de portones pertenecían a una colección combinada y repetían contenido después de crear el portfolio dedicado de portones.

**How to apply:** Al agregar proyectos o filtros públicos, conserva las fichas nuevas bajo `/gates/portfolio` y no reincorpores los slugs históricos a `/iron-doors/portfolio` ni al portfolio público general. Mantén las tarjetas del landing como enlaces al `portfolioHref` del servicio; las galerías detalladas y las imágenes viven en el portfolio.