---
name: Fallback de documentos bilingües
description: Regla para contenido legal o editorial disponible en algunos idiomas antes que en otros.
---

Los documentos bilingües deben admitir traducciones parciales. La selección del idioma debe usar el contenido localizado cuando existe y volver al idioma base cuando no existe, incluyendo la navegación interna del documento.

**Why:** El selector global puede cambiar a un idioma cuya colección de documentos aún no está completa; acceder directamente a esa colección produce un error de renderizado y deja inutilizable la página.

**How to apply:** Modelar el diccionario localizado como parcial, definir siempre el idioma base y resolver una única colección efectiva con fallback antes de leer el documento actual o sus enlaces relacionados.