---
name: Legacy portfolio public slugs
description: Production portfolio rows created before slug support may expose a generated public slug while storing no slug.
---

Los proyectos antiguos del portafolio pueden tener `slug` nulo en la base de producción, aunque la API les entregue un slug público generado desde el título.

**Why:** Una compatibilidad basada en la columna almacenada no coincide con esos registros y deja `collectionSlugs` vacío aunque el identificador visible sea correcto.

**How to apply:** Para puentes explícitos de datos históricos, comparar con el helper que genera el slug público canónico; no inferir categorías desde títulos o tipos.