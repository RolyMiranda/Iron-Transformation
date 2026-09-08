---
name: Descripciones bilingües de tienda
description: Regla para evitar que el idioma guardado de un producto se filtre a páginas y textos de promoción.
---

Los productos de tienda necesitan descripciones explícitas en inglés y español cuando se muestran o comparten según el idioma activo; no conviene depender de un único campo `description` que puede quedar guardado en el idioma equivocado.

**Why:** Un listing o una descripción histórica en español puede reaparecer en una página inglesa o en un texto copiado para Marketplace aunque el nombre del producto esté traducido.

**How to apply:** Resolver el texto localizado antes de renderizar la ficha, generar metadata o construir captions/listings; dejar la versión española disponible para el selector ES.