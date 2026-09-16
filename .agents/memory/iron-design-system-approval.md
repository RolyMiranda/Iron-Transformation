---
name: Aprobación del sistema visual
description: Regla de aprobación para aplicar el sistema visual extraído a las pantallas existentes.
---

El sistema de diseño extraído de Iron Transformation debe presentarse como un artefacto independiente antes de modificar cualquier pantalla existente. La migración de `iron-transformation` o `iron-admin-panel` requiere aprobación explícita del usuario.

**Why:** El usuario pidió separar la extracción del sistema de la decisión posterior de restilizar las pantallas, para poder revisar tokens, logo, tipografías y componentes sin introducir cambios visuales prematuros.

**How to apply:** Cuando el sistema sea aprobado, migrar consumidores uno por uno usando el paquete compartido, comenzando por un primitive renderizado y verificando typecheck/preview antes de ampliar la migración.